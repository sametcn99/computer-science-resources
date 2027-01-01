import { runtime, schemaVersion } from '../../../../shared/runtime/database'
import { current } from '../../../../shared/rss/publication'
import type { Entry } from '../../../../shared/resources'
import type { Post } from '../../../../shared/rss/posts'
import { all, catalogOrderId } from '../../catalog'
import independent from '../../../../data/catalog-settings/independent.json'
import { resourcePath } from '../../shared'
import { invalid, json } from '../../search-db/common'
import type { Brief, Card, PickGroup, StoryPost } from '../brief'

function card(row: Entry): Card {
  return {
    name: row.name,
    href: resourcePath(row),
    url: row.url,
    topic: row.subtopic ?? row.topic,
    addedAt: row.addedAt,
    entry: row
  }
}
const catalog = [...new Map(all.map((row) => [row.url, row])).values()]
const recent = catalog.slice().sort((a, b) => b.addedAt.localeCompare(a.addedAt))
let rotation = -1
let picks: PickGroup[] | undefined
function suggestions() {
  const week = Math.floor(Date.now() / 604800000)
  if (picks && week === rotation) return picks
  rotation = week
  function group(title: string, accept: (r: Entry) => boolean) {
    const candidates = catalog.filter((r) => r.accessCheck?.status !== 'unconfirmed' && accept(r))
    const choices = candidates.sort((a, b) => a.addedAt.localeCompare(b.addedAt))
    // Rotate through the whole catalog. Keep a mix of older resources and fresh entries.
    const selection = Array.from(
      { length: Math.min(18, choices.length) },
      (_, i) => choices[(Math.floor((i * choices.length) / 18) + week) % choices.length]
    )
    const weekly = choices.length < 18 ? choices : selection
    if (title === 'Personal blog') {
      const reviewed = choices.filter((r) => independent.includes(r.url))
      const selected = reviewed.map((_, i) => reviewed[(week + i) % reviewed.length]).slice(0, 6)
      return { title, options: [...new Set([...selected, ...weekly])].slice(0, 18).map(card) }
    }
    return { title, options: weekly.map(card) }
  }
  picks = [
    group('Personal blog', (r) => r.topic === 'Personal Blogs'),
    group('Practice', (r) => r.category === 'interactive' || r.category === 'practice-projects'),
    group('Research', (r) => r.topic === 'Research Archives' || r.topic === 'Academic Journals')
  ]
  return picks
}
const size = 48
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const part = params.get('part')
  const after = Number(params.get('cursor') ?? 0)
  const requested = params.get('version')
  if (
    !Number.isSafeInteger(after) ||
    after < 0 ||
    (part !== null && !['posts', 'resources'].includes(part)) ||
    !!part !== !!requested ||
    !!part !== !!after
  )
    return invalid()
  const db = runtime()
  function build() {
    const { version: feed, updated } = current(db)
    const unavailable = !db || schemaVersion(db) < 13
    const version = catalogOrderId + '.' + feed + (unavailable ? '.offline' : '')
    if (requested && requested !== version) return invalid(409)
    const start = part === 'resources' ? after : 0
    const resources = part === 'posts' ? [] : recent.slice(start, start + size).map(card)
    const posts: StoryPost[] = []
    let nextPosts: number | null = null
    if (db && !unavailable && part !== 'resources') {
      const rows = db
        .query<
          { id: number; payload: string; story: number | null },
          [string, number, number, number]
        >(
          'SELECT p.id,a.payload,s.story FROM positions p JOIN articles a ON a.id=p.article JOIN discovery_dates d ON d.item=a.id LEFT JOIN rss_story_members s ON s.slot=p.slot AND s.position=p.id WHERE p.slot=(SELECT slot FROM publications WHERE version=?) AND p.id>? AND (d.expires IS NULL OR d.expires>?) ORDER BY p.id LIMIT ?'
        )
        .all(feed, after, Date.now(), size + 1)
      if (rows.length > size) {
        rows.pop()
        nextPosts = rows.at(-1)!.id
      }
      for (const { payload, story } of rows) {
        const { title, url, source, author, published, publisherUrl, articleId, expiresAt }: Post =
          JSON.parse(payload)
        posts.push({
          title,
          url,
          source,
          author,
          published,
          publisherUrl,
          articleId,
          expiresAt,
          story: story ?? undefined
        })
      }
    }
    const result: Brief = {
      version,
      updated,
      unavailable,
      posts,
      resources,
      suggestions: part ? [] : suggestions(),
      nextPosts,
      nextResources: part !== 'posts' && start + size < recent.length ? start + size : null
    }
    // Revalidate cached pages on each navigation, including removals and rolling expiry.
    const etag = '"' + Bun.hash(JSON.stringify(result)).toString(16) + '"'
    const response =
      request.headers.get('if-none-match') === etag
        ? new Response(null, { status: 304 })
        : json(result)
    response.headers.set('Cache-Control', 'private, no-cache')
    response.headers.set('ETag', etag)
    return response
  }
  return db ? db.transaction(build)() : build()
}
