import { runtime } from '../../../shared/runtime/database'
import { deadline } from '../../../shared/rss/links'
import type { Post } from '../../../shared/rss/posts'
import type { Entry } from '../shared'

export type PostLink = Pick<Post, 'title' | 'source' | 'author' | 'url' | 'publisherUrl'> & {
  summary?: string
  articleId: string
  published: string
  expiresAt: number
}

// Each group starts with the URL the reader filters on, followed by catalog
// aliases of the same feed. Only inspect articles until one live post matches.
export function resourcePublishers(version: string, db = runtime(), now = Date.now()) {
  if (!db) return []
  const groups = new Map<string, string[]>()
  const rows = db.query<{ publisher: string; alias: string | null }, [string, number]>(`
    SELECT f.value ->> 0 AS publisher, alias.url AS alias
    FROM publications p, json_each(p.facets) f
    LEFT JOIN sources s ON s.url=(f.value ->> 0)
    LEFT JOIN sources alias ON alias.feed=s.feed AND alias.url<>s.url
    WHERE p.version=? AND EXISTS (
      SELECT 1 FROM articles a CROSS JOIN positions i ON i.article=a.id AND i.slot=p.slot
      WHERE a.source=(f.value ->> 0) AND json_extract(a.payload,'$.expiresAt')>?
        AND json_extract(a.payload,'$.kind') IS NULL
    )`)
  for (const { publisher, alias } of rows.iterate(version, now)) {
    const group = groups.get(publisher) ?? [publisher]
    if (alias) group.push(alias)
    groups.set(publisher, group)
  }
  return [...groups.values()]
}

export function hasPublisher(url: string, db = runtime()) {
  return !!db?.query('SELECT 1 FROM sources WHERE url=? AND feed IS NOT NULL').get(url)
}

export function resourcePosts(
  url: string,
  related: Pick<Entry, 'url'>[],
  db = runtime(),
  now = Date.now()
) {
  const own: PostLink[] = []
  const similar: PostLink[] = []
  if (!db) return { own, similar }

  // The worker selects one publisher URL per feed. Resolve aliases through that
  // exact feed, never by hostname. The current resource wins a shared feed.
  const rows = db.query<{ own: number; payload: string }, [string, number]>(`
    WITH requested AS (SELECT value url, key=0 own FROM json_each(?)),
    publishers AS (
      SELECT url, max(own) own FROM (
        SELECT url, own FROM requested
        UNION ALL
        SELECT alias.url, r.own FROM requested r
        JOIN sources s ON s.url=r.url JOIN sources alias ON alias.feed=s.feed
      ) GROUP BY url
    ), ranked AS (
      SELECT s.own, a.id, p.id position,
        row_number() OVER (PARTITION BY a.source ORDER BY p.id) AS n
      FROM publishers s CROSS JOIN articles a ON a.source=s.url
      CROSS JOIN positions p ON p.article=a.id AND p.slot=(SELECT max(slot) FROM publications)
      WHERE json_extract(a.payload,'$.expiresAt')>?
        AND json_extract(a.payload,'$.articleId') IS NOT NULL
        AND json_extract(a.payload,'$.kind') IS NULL
    )
    SELECT r.own, a.payload FROM ranked r JOIN articles a ON a.id=r.id
    WHERE r.n<=6 ORDER BY r.n,r.position`)
  for (const row of rows.iterate(JSON.stringify([url, ...related.map((r) => r.url)]), now)) {
    const group = row.own ? own : similar
    if (group.length >= 6) continue
    const {
      title,
      author,
      summary,
      source,
      published,
      articleId,
      expiresAt,
      url: postUrl,
      publisherUrl
    }: Post = JSON.parse(row.payload)
    if (
      !published ||
      !Number.isFinite(Date.parse(published)) ||
      !articleId ||
      !expiresAt ||
      deadline(articleId) !== expiresAt
    )
      continue
    group.push({
      url: postUrl,
      publisherUrl,
      title,
      ...(author ? { author } : {}),
      source,
      published,
      articleId,
      expiresAt,
      summary: row.own ? summary.slice(0, 180) : undefined
    })
  }
  // Give each publisher a place before filling the remaining slots, then show newest first.
  similar.sort((a, b) => b.published.localeCompare(a.published))
  return { own, similar }
}
