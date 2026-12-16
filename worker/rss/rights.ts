import type { Database } from 'bun:sqlite'
import type { Post } from '../../shared/rss/posts'
import { compilePolicy, policyVersion, type Removal } from '../../shared/rss/rights'
import { rules } from './rules'
import { removeUnpublishedArticles } from './search-index'

export function publicationPolicy(db: Database) {
  const removals = db
    .query<Removal, []>('SELECT kind,target FROM rss_removals ORDER BY kind,target')
    .all()
  const linksOnly = db
    .query<{ host: string }, []>('SELECT host FROM crawler_links ORDER BY host')
    .all()
    .map((row) => row.host)
  // Only tighten publisher permissions. Preserve explicit exclusions and the existing wire format.
  const hosts = new Set(linksOnly)
  const publishers = rules.policy.publishers
    .map((rule) => {
      if (rule.mode === 'excluded') {
        for (const host of rule.hosts) hosts.delete(host)
        return rule
      }
      return { ...rule, hosts: rule.hosts.filter((host) => !hosts.has(host)) }
    })
    .filter((rule) => rule.hosts.length)
  if (hosts.size) publishers.push({ hosts: [...hosts], mode: 'links-only' })
  const config = { ...rules.policy, removals, publishers }
  const policy = compilePolicy(config)
  const data = JSON.stringify(config)
  const version = Bun.SHA256.hash(data, 'hex')
  if (policyVersion(db) === version) return policy

  // Revoke both cursor generations, their compressed exports and FTS documents.
  // The surrounding transaction builds a fresh snapshot before readers see it.
  db.run('DELETE FROM positions; DELETE FROM publications')
  removeUnpublishedArticles(db)
  // Revalidate feeds after lifting a restriction, as a 304 cannot refill an excerpt.
  const previous = db
    .query<{ config: string }, []>('SELECT config FROM rss_policy WHERE id=1')
    .get()
  if (previous) {
    const old = JSON.parse(previous.config)
    if (
      old.defaultMode !== config.defaultMode ||
      old.publishers.some(
        (rule: (typeof publishers)[number]) =>
          !publishers.some((next) => JSON.stringify(rule) === JSON.stringify(next))
      )
    )
      db.run('UPDATE feeds SET etag=NULL,modified=NULL')
  }
  const update = db.query('UPDATE rss_events SET payload=? WHERE url=?')
  const remove = db.query('DELETE FROM rss_events WHERE url=?')
  for (const { url, payload } of db
    .query<{ url: string; payload: string }, []>('SELECT url,payload FROM rss_events')
    .all()) {
    const old: Post = JSON.parse(payload)
    const post = policy.apply(old)
    if (!post) remove.run(url)
    else if (JSON.stringify(post) !== payload) update.run(JSON.stringify(post), url)
  }
  db.run('INSERT OR REPLACE INTO rss_policy VALUES(1,?,?)', [version, data])
  return policy
}
