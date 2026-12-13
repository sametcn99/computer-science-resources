import { Database } from 'bun:sqlite'
import { parseArgs } from 'node:util'
import { runtimePath, storage } from '../../shared/runtime/database'
import { articleIdentity, compilePolicy, fingerprint, type Removal } from '../../shared/rss/rights'
import { signed } from '../../shared/rss/links'
import type { Post } from '../../shared/rss/posts'
import { selectSources, sites } from '../catalog'
import { openStore } from './store'
import { revisionTarget } from './quality'
import { rules } from './rules'

export function selection(args: string[]) {
  const { values: v } = parseArgs({
    args,
    strict: true,
    options: {
      article: { type: 'string' },
      publisher: { type: 'string' },
      'dry-run': { type: 'boolean' },
      apply: { type: 'boolean' }
    }
  })
  if ((v.article === undefined) === (v.publisher === undefined) || (v.apply && v['dry-run']))
    throw Error('Choose --article URL or --publisher hostname and an optional --dry-run or --apply')
  let removal: Removal
  if (v.publisher !== undefined) {
    const host = v.publisher.toLowerCase()
    if (
      !/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/.test(host) ||
      URL.parse('https://' + host)?.hostname !== host
    )
      throw Error('Expected one exact public hostname')
    removal = { kind: 'publisher', target: fingerprint(host) }
  } else {
    const url = URL.parse(v.article!)
    if (
      !url ||
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      signed(url) ||
      url.href.length > 4096
    )
      throw Error('Use an unsigned public article URL from the reader')
    revisionTarget(url)
    removal = { kind: 'article', target: fingerprint(articleIdentity(url.href)) }
  }
  return { removal, apply: v.apply === true }
}

export function impact(db: Database, removal: Removal) {
  const policy = compilePolicy({ ...rules.policy, publishers: [], removals: [removal] })
  const matched = new Set<string>()
  const count = (table: 'rss_events' | 'articles') => {
    let total = 0
    for (const row of db.query<{ payload: string }, []>('SELECT payload FROM ' + table).iterate()) {
      const post: Post = JSON.parse(row.payload)
      if (!policy.apply(post)) {
        total++
        matched.add(post.url)
      }
    }
    return total
  }
  const events = count('rss_events')
  const indexedVersions = count('articles')
  let cached = 0
  for (const { url, posts } of db
    .query<{ url: string; posts: string }, []>('SELECT url,posts FROM feeds')
    .iterate())
    for (const post of JSON.parse(posts))
      if (!policy.apply(post, url)) {
        cached++
        matched.add(post.url)
      }
  return { events, indexedVersions, cached, distinctURLs: matched.size }
}
if (import.meta.main) {
  const { removal, apply } = selection(Bun.argv.slice(2))
  const reader = new Database(runtimePath, { readonly: true })
  try {
    console.log(apply ? 'Requested removal' : 'Dry run', removal.kind, impact(reader, removal))
  } finally {
    reader.close()
  }
  if (apply) {
    const inventory = await sites()
    const db = openStore(storage, selectSources(inventory), Date.now(), inventory, removal)
    try {
      const remaining = impact(db, removal)
      if (remaining.distinctURLs) throw Error('Incomplete removal')
      console.log(
        'RSS suppression saved. Verify delivery workers and external copies separately.',
        remaining
      )
    } finally {
      db.close()
    }
  }
}
