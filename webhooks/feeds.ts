import { policyVersion } from '../shared/rss/rights'
import { mostRead } from './most-read'
import { randomBytes } from 'node:crypto'
import type { Article, Config } from '../shared/connections'
import { runtime } from '../shared/runtime/database'
import { allowed, db, decrypt, box, recent, siteOrigin } from './store'

db.run(
  'CREATE TABLE IF NOT EXISTS personal_feeds(connection TEXT PRIMARY KEY REFERENCES connections ON DELETE CASCADE, digest TEXT UNIQUE, secret TEXT, updated INTEGER)'
)
function digest(token: string) {
  return box.mac('feed-digest', Bun.SHA256.hash(token, 'hex'))
}
export function rotateFeed(id: string) {
  const token = randomBytes(32).toString('hex')
  db.run('INSERT OR REPLACE INTO personal_feeds VALUES(?,?,?,?)', [
    id,
    digest(token),
    box.encrypt(id, 'feed', id, token),
    Date.now()
  ])
}
export function feedToken(id: string): string | null {
  const row = db
    .query<{ secret: string }, [string]>('SELECT secret FROM personal_feeds WHERE connection=?')
    .get(id)
  return row ? box.decrypt<string>(id, 'feed', id, row.secret) : null
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: Strip characters forbidden in XML 1.0.
const invalidXml = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g
const xml = (value: string) => Bun.escapeHTML(value.toWellFormed().replace(invalidXml, ''))
const types = {
  xml: 'application/rss+xml',
  atom: 'application/atom+xml',
  json: 'application/feed+json'
}
function serialize(
  format: keyof typeof types,
  name: string,
  posts: Article[],
  self: string,
  updated: string
) {
  const home = new URL('/rss', siteOrigin).href
  if (format === 'json')
    return JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: name,
      home_page_url: home,
      feed_url: self,
      items: posts.map((p) => ({
        id: p.url,
        url: p.url,
        title: p.title,
        content_text: p.summary || p.title,
        date_published: p.published ?? undefined,
        authors: [{ name: p.author || p.source.name, url: p.source.url }],
        tags: [p.source.topic]
      }))
    })
  const header = '<?xml version="1.0" encoding="UTF-8"?>'
  if (format === 'atom') {
    const entries = posts.map(
      (p) =>
        '<entry><id>' +
        xml(p.url) +
        '</id><title>' +
        xml(p.title) +
        '</title><link href="' +
        xml(p.url) +
        '"/><updated>' +
        xml(p.published || updated) +
        '</updated><author><name>' +
        xml(p.author || p.source.name) +
        '</name></author><summary>' +
        xml(p.summary) +
        '</summary></entry>'
    )
    return (
      header +
      '<feed xmlns="http://www.w3.org/2005/Atom"><id>' +
      xml(self) +
      '</id><title>' +
      xml(name) +
      '</title><author><name>CSBuddy</name></author><link rel="self" href="' +
      xml(self) +
      '"/><link href="' +
      xml(home) +
      '"/><updated>' +
      updated +
      '</updated>' +
      entries.join('') +
      '</feed>'
    )
  }
  const items = posts.map(
    (p) =>
      '<item><title>' +
      xml(p.title) +
      '</title><link>' +
      xml(p.url) +
      '</link><guid>' +
      xml(p.url) +
      '</guid>' +
      (p.author ? '<dc:creator>' + xml(p.author) + '</dc:creator>' : '') +
      '<description>' +
      xml(p.summary || p.title) +
      '</description><category>' +
      xml(p.source.topic) +
      '</category><pubDate>' +
      new Date(p.published || updated).toUTCString() +
      '</pubDate></item>'
  )
  return (
    header +
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>' +
    xml(name) +
    '</title><link>' +
    xml(home) +
    '</link><atom:link href="' +
    xml(self) +
    '" rel="self" type="application/rss+xml"/><description>Selected articles from CSBuddy</description><lastBuildDate>' +
    new Date(updated).toUTCString() +
    '</lastBuildDate>' +
    items.join('') +
    '</channel></rss>'
  )
}

const cache = new Map<string, { expires: number; posts: Article[] }>()
export function readFeed(filename: string, etag: string | null) {
  const match = /^([a-f0-9]{64})\.(xml|atom|json)$/.exec(filename)
  if (!match) return new Response(null, { status: 404 })
  const format = match[2] as keyof typeof types
  const row = db
    .query<{ id: string; config: string; status: string; updated: number }, [string]>(
      'SELECT c.id,c.config,c.status,f.updated FROM personal_feeds f JOIN connections c ON f.connection=c.id WHERE f.digest=?'
    )
    .get(digest(match[1]))
  if (!row || row.status === 'pending' || row.status === 'stopped')
    return new Response(null, { status: 404 })
  if (row.status === 'paused')
    return new Response(null, { status: 503, headers: { 'Retry-After': '3600' } })
  if (!allowed('read:' + row.id, 60, 60000))
    return new Response(null, { status: 429, headers: { 'Retry-After': '60' } })
  const source = runtime()
  if (!source) return new Response(null, { status: 503 })
  const version = source
    .query<{ version: string; updated: string }, []>(
      "SELECT version,json_extract(manifest,'$.updated') updated FROM publications ORDER BY slot DESC LIMIT 1"
    )
    .get()
  const config: Config = decrypt(row.id, row.config)
  const cacheKey = digest(
    row.config + (version?.version ?? 'empty') + (policyVersion(source) ?? '')
  )
  let entry = cache.get(cacheKey)
  if (!entry || entry.expires <= Date.now()) {
    const posts = config.mostRead ? mostRead(config, config.limit) : recent(config, 50)
    if (!posts) return new Response(null, { status: 503, headers: { 'Retry-After': '60' } })
    entry = { posts, expires: Date.now() + (config.mostRead ? 30000 : 60000) }
    if (cache.size >= 128) cache.delete(cache.keys().next().value!)
    cache.set(cacheKey, entry)
  }
  const updated = new Date(
    Math.max(row.updated, Date.parse(version?.updated ?? '') || 0)
  ).toISOString()
  const body = serialize(
    format,
    config.name,
    config.mostRead ? entry.posts.filter((p) => (p.expiresAt ?? 0) > Date.now()) : entry.posts,
    new URL('/feeds/' + filename, siteOrigin).href,
    updated
  )
  const tag = '"' + digest(body) + '"'
  const headers = {
    'Content-Type': types[format] + '; charset=utf-8',
    'Cache-Control': 'private, no-cache',
    ETag: tag,
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff'
  }
  return etag === tag
    ? new Response(null, { status: 304, headers })
    : new Response(body, { headers })
}
