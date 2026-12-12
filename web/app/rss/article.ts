import type { Database } from 'bun:sqlite'
import type { Entry } from '../shared'
import { registeredDomain } from '../../../shared/domains'
import { normalize, aliases } from '../../../shared/search'
import { runtime } from '../../../shared/runtime/database'
import { deadline } from '../../../shared/rss/links'
import type { Post } from '../../../shared/rss/posts'

export function article(id: string): Post | undefined {
  if (deadline(id) <= Date.now()) return
  const row = runtime()
    ?.query<{ payload: string }, [string]>(
      "SELECT payload FROM rss_events WHERE json_extract(payload,'$.articleId')=?"
    )
    .get(id)
  if (!row) return
  const post: Post = JSON.parse(row.payload)
  const target = URL.parse(post.url)
  if (
    !post.kind &&
    (!post.publisherUrl || URL.parse(post.publisherUrl)?.origin === target?.origin) &&
    post.expiresAt === deadline(id) &&
    target &&
    ['https:', 'http:'].includes(target.protocol) &&
    !target.username &&
    !target.password
  )
    return post
}
export function publisherPosts(post: Post) {
  return (
    runtime()
      ?.query<{ payload: string }, [string, string, number]>(`SELECT payload FROM rss_events
 WHERE json_extract(payload,'$.source.url')=? AND url<>? AND json_extract(payload,'$.articleId') IS NOT NULL AND json_extract(payload,'$.expiresAt')>?
 ORDER BY json_extract(payload,'$.published') DESC LIMIT 5`)
      .all(post.source.url, post.url, Date.now())
      .map(({ payload }) => JSON.parse(payload) as Post) ?? []
  )
}

// Search the current feed only. Older event links can still have same-publisher siblings.
export function relatedPosts(post: Post, db = runtime(), now = Date.now()) {
  if (!db) return []
  const words = [...new Set(normalize(post.title).split(' '))]
    .filter((w) => (w.length >= 3 || aliases.has(w)) && !stop.has(w) && /\p{L}/u.test(w))
    .slice(0, 10)
  const results: Post[] = []
  const titles = new Set([normalize(post.title)])
  const sources = new Set([post.source.url])
  const select = (rows: { payload: string }[]) => {
    for (const row of rows) {
      const item: Post = JSON.parse(row.payload)
      const title = normalize(item.title)
      if (
        !item.articleId ||
        deadline(item.articleId) <= now ||
        item.kind ||
        sources.has(item.source.url) ||
        titles.has(title)
      )
        continue
      titles.add(title)
      sources.add(item.source.url)
      results.push(item)
      if (results.length === 4) break
    }
  }
  const active = `JOIN positions p ON p.article=a.id
    WHERE p.slot=(SELECT max(slot) FROM publications) AND a.source<>? AND a.url<>?
    AND json_extract(a.payload,'$.expiresAt')>?`
  const args = [post.source.url, post.url, now] as const
  if (words.length) {
    const match = '{title body}:(' + words.map((w) => '"' + w + '"').join(' OR ') + ')'
    select(
      db
        .query<{ payload: string }, [string, string, number, string]>(`
      SELECT a.payload FROM terms JOIN articles a ON terms.rowid=a.id
      ${active} AND terms MATCH ?
      ORDER BY bm25(terms,5,0,1),p.id LIMIT 48`)
        .all(...args, match)
    )
  }
  if (results.length < 4 && post.source.topic) {
    select(
      db
        .query<{ payload: string }, [string, string, number, string]>(`
      SELECT a.payload FROM articles a ${active} AND a.topic=?
      ORDER BY p.id LIMIT 80`)
        .all(...args, post.source.topic)
    )
  }
  return results
}

const stop = new Set(
  'the and for how why are can has had was its you our not new now this that with from what your into have they their when about more using guide introduction best first some learn engineering blog news update release part building build use all will out one get make than does which should'.split(
    ' '
  )
)

// Keep the highest-ranked match for each site, even when one domain dominates the first results.
export function learningResources(db: Database, match: string, post: Post) {
  const rows = db
    .query<{ url: string; payload: string }, [string, string, string]>(`
 SELECT items.url, items.payload FROM terms JOIN items ON items.id=terms.rowid
 WHERE terms MATCH ? AND items.url NOT IN (?,?)
 ORDER BY bm25(terms,5,2),items.id`)
    .iterate(match, post.url, post.source.url)
  const resources = new Map<string, Entry>()
  for (const { url, payload } of rows) {
    const domain = registeredDomain(new URL(url).hostname)
    if (resources.has(domain)) continue
    resources.set(domain, JSON.parse(payload))
    if (resources.size === 6) break
  }
  return [...resources.values()]
}
