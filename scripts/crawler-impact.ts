// Always offline. Inspect current catalog URLs and saved mappings without opening a writer.
import { Database } from 'bun:sqlite'
import { existsSync } from 'node:fs'
import { runtimePath, schemaVersion } from '../shared/runtime/database'
import { catalogSources } from '../worker/catalog'
import { allowed, type Robots } from '../worker/robots'

const db = existsSync(runtimePath) ? new Database(runtimePath, { readonly: true }) : undefined
const saved =
  db?.query<{ url: string; feed: string | null }, []>('SELECT url,feed FROM sources').all() ?? []
const feeds = new Map(saved.map((row) => [row.url, row.feed]))
const policies = new Map<string, Robots>()
if (db && schemaVersion(db) >= 10) {
  for (const row of db
    .query<{ host: string; policy: string }, [number]>(
      'SELECT host,policy FROM crawler_rules WHERE expires>?'
    )
    .all(Date.now()))
    policies.set(row.host, JSON.parse(row.policy))
}
db?.close()
const sources = await catalogSources()
const hosts = new Map<
  string,
  {
    discovery: number
    feed: number
    allowed: number
    blocked: number
    unknown: number
    slow: number
  }
>()
const seen = new Set<string>()
function check(value: string, mode: 'discovery' | 'feed') {
  const url = new URL(value)
  const key = mode + ' ' + url.href
  if (seen.has(key)) return
  seen.add(key)
  const host = url.hostname
  const row = hosts.get(host) ?? {
    discovery: 0,
    feed: 0,
    allowed: 0,
    blocked: 0,
    unknown: 0,
    slow: 0
  }
  row[mode]++
  const policy = policies.get(host)
  if (!policy) row.unknown++
  else if (!allowed(url, policy, mode)) row.blocked++
  else {
    row.allowed++
    if (policy.delay > 2000) row.slow++
  }
  hosts.set(host, row)
}
for (const source of sources) {
  const feed = source.feedUrl ?? feeds.get(source.url)
  if (feed) check(feed, 'feed')
  else check(source.url, 'discovery')
}
const rows = [...hosts]
  .map(([host, row]) => ({ host, ...row }))
  .sort(
    (a, b) =>
      b.blocked - a.blocked ||
      b.discovery + b.feed - a.discovery - a.feed ||
      a.host.localeCompare(b.host)
  )
const summary = {
  catalog: sources.length,
  saved: saved.length,
  mapped: saved.filter((r) => r.feed).length,
  hosts: rows.length,
  targets: seen.size,
  unknown: rows.reduce((n, r) => n + r.unknown, 0),
  blocked: rows.reduce((n, r) => n + r.blocked, 0),
  allowed: rows.reduce((n, r) => n + r.allowed, 0),
  feeds: rows.reduce((n, r) => n + r.feed, 0)
}
console.log(JSON.stringify({ generated: new Date().toISOString(), summary, rows }))
