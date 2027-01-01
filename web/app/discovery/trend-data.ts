import type { Database } from 'bun:sqlite'
import aliases from '../../../data/start/trends.json'
import { registeredDomain } from '../../../shared/domains'
import { articleIdentity } from '../../../shared/rss/links'
import { current } from '../../../shared/rss/publication'
import type { StoryPost } from './brief'

const terms = new Map(
  Object.entries(aliases).flatMap(([name, words]) => words.map((word) => [word, name] as const))
)
export function subjects(title: string) {
  const words = title.toLowerCase().match(/[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*(?:\+\+|#)?/gu) ?? []
  const matches = new Set<string>()
  for (const [i, word] of words.entries()) {
    const label = terms.get(word) ?? terms.get(word + ' ' + words[i + 1])
    if (label) matches.add(label)
  }
  if (
    /\b(?:golang|go (?:runtime|modules?|1\.\d+|programming|language|concurrency)|in Go\b|with Go\b)/i.test(
      title
    ) &&
    (/\bgolang\b/i.test(title) || /\bGo\b/.test(title))
  )
    matches.add('Go')
  if (/(?:^|\s)\.NET\b/i.test(title)) matches.add('.NET')
  if (/\bReact\b/.test(title) && !/(?:to|users|fans|people|markets|devs) React\b/i.test(title))
    matches.add('React')
  return [...matches]
}
export type TrendWindow = '24h' | '7d'
export type Trend = { name: string; count: number; change: number | null }
export type Report = {
  version: string
  updated: string
  window: TrendWindow
  asOf: number
  validUntil: number
  topics: Trend[]
  selected?: string
  rows: StoryPost[]
  next: number | null
}
type Candidate = { row: StoryPost; stamp: number; site: string; identity: string; topics: string[] }
const day = 86400000
export function candidate(row: StoryPost, stamp = Date.parse(row.published ?? '')): Candidate {
  return {
    row,
    stamp,
    site: registeredDomain(new URL(row.source.url).hostname),
    identity: articleIdentity(row.publisherUrl ?? row.url),
    topics: subjects(row.title)
  }
}
export function rank(rows: Candidate[], window: TrendWindow, now: number) {
  const width = window === '7d' ? 7 * day : day
  const start = now - width,
    previous = start - width
  const map = new Map<
    string,
    { latest: number; sites: Map<string, StoryPost>; before: Set<string> }
  >()
  const originals = new Set<string>(),
    stories = new Set<number>()
  let complete = false,
    validUntil = now + 5 * 60000
  // Publication order is newest first. One representative per credited site per
  // subject. Track both URL and story ID to catch cross-posts with new URLs.
  for (const { row, stamp, site, identity, topics } of rows) {
    if (!Number.isFinite(stamp) || row.kind || (row.expiresAt && row.expiresAt <= now)) continue
    if (stamp > now) {
      validUntil = Math.min(validUntil, stamp)
      continue
    }
    if (row.expiresAt) validUntil = Math.min(validUntil, row.expiresAt)
    if (stamp <= previous) {
      complete = true
      continue
    }
    if (!topics.length) continue
    const recent = stamp > start
    validUntil = Math.min(validUntil, stamp + (recent ? width : 2 * width))
    if (originals.has(identity) || (row.story != null && stories.has(row.story))) continue
    originals.add(identity)
    if (row.story != null) stories.add(row.story)
    for (const name of topics) {
      let item = map.get(name)
      if (!item) {
        item = { latest: stamp, sites: new Map(), before: new Set() }
        map.set(name, item)
      }
      if (recent) {
        if (!item.sites.has(site)) item.sites.set(site, row)
      } else item.before.add(site)
    }
  }
  const topics: Trend[] = []
  for (const [name, { sites, before }] of map) {
    if (sites.size < 3) continue
    topics.push({
      name,
      count: sites.size,
      change: complete && before.size >= 3 ? sites.size - before.size : null
    })
  }
  topics.sort(
    (a, b) =>
      b.count - a.count ||
      (b.change ?? 0) - (a.change ?? 0) ||
      map.get(b.name)!.latest - map.get(a.name)!.latest ||
      a.name.localeCompare(b.name)
  )
  const top = topics.slice(0, 5)
  const evidence = new Map(top.map((t) => [t.name, Array.from(map.get(t.name)!.sites.values())]))
  return { topics: top, validUntil, evidence, asOf: now }
}

type Snapshot = ReturnType<typeof rank>
type Cache = { feed: string; rows: Candidate[]; windows: Partial<Record<TrendWindow, Snapshot>> }
const cache = new WeakMap<Database, Cache>()
function read(db: Database, feed: string) {
  const entries = db
    .query<
      { stamp: number; payload: string; story: number | null; expires: number | null },
      [string]
    >(
      'SELECT d.stamp, a.payload, d.expires, s.story FROM positions p JOIN discovery_dates d ON d.item=p.article JOIN articles a ON a.id=p.article LEFT JOIN rss_story_members s ON s.slot=p.slot AND s.position=p.id WHERE p.slot=(SELECT slot FROM publications WHERE version=?) ORDER BY d.stamp DESC, p.id'
    )
    .iterate(feed)
  const rows: Candidate[] = []
  for (const item of entries) {
    const { title, url, publisherUrl, published, source, articleId, author, kind }: StoryPost =
      JSON.parse(item.payload)
    if (kind || !published) continue
    rows.push(
      candidate(
        {
          title,
          url,
          publisherUrl,
          published,
          source,
          articleId,
          author,
          expiresAt: item.expires ?? undefined,
          story: item.story ?? undefined
        },
        item.stamp
      )
    )
  }
  return rows
}
export function report(
  db: Database,
  window: TrendWindow,
  selected?: string,
  cursor = 0,
  requested?: string,
  now = Date.now()
): Report | 400 | 409 {
  const { version: feed, updated } = current(db)
  let entry = cache.get(db)
  if (!entry || entry.feed !== feed) {
    entry = { feed, rows: read(db, feed), windows: {} }
    cache.set(db, entry)
  }
  let snapshot = entry.windows[window]
  if (!snapshot || snapshot.validUntil <= now || now < snapshot.asOf) {
    snapshot = rank(entry.rows, window, now)
    entry.windows[window] = snapshot
  }
  const { topics, validUntil, asOf, evidence } = snapshot
  const version = feed + '.' + window + '.' + Bun.hash(JSON.stringify([...evidence])).toString(16)
  if (requested && requested !== version) return 409
  const rows = selected ? evidence.get(selected) : []
  if (!rows || (cursor && cursor >= rows.length)) return 400
  return {
    version,
    window,
    updated,
    asOf,
    validUntil,
    topics,
    selected,
    rows: rows.slice(cursor, cursor + 12),
    next: cursor + 12 < rows.length ? cursor + 12 : null
  }
}
