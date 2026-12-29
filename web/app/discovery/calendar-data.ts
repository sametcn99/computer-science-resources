import type { Database } from 'bun:sqlite'
import type { Post } from '../../../shared/rss/posts'
import { current } from '../../../shared/rss/publication'
import type { StoryPost } from './brief'

const ms = 86400000
export const calendarDay = (stamp: number) => new Date(stamp).toISOString().slice(0, 10)
export type RangeDay = { day: string; count: number }
export type PublicationCalendar = {
  name: string
  version: string
  days: RangeDay[]
  selected?: string
  rows: StoryPost[]
  coverage: string[]
  outage: boolean
  missing: boolean
  checked?: number
  updated: string
  changed: boolean
}

// Both calendar and drill-down are read from a single publication snapshot.
// Use only the credited source, even if other sites share a host or a feed.
export function calendarData(
  db: Database,
  url: string,
  selected?: string,
  version?: string,
  now = Date.now()
): PublicationCalendar {
  const publication = current(db)
  const start = Math.floor(now / ms) * ms - 29 * ms
  const days = Array.from({ length: 30 }, (_, i) => ({
    day: calendarDay(start + i * ms),
    count: 0
  }))
  const result: PublicationCalendar = {
    version: publication.version,
    days,
    rows: [],
    name: url,
    coverage: [
      'Counts cover distinct dated articles credited to this publisher before personal filters or story grouping. Only up to 20 posts per feed are retained for 30 days. Gaps can reflect refresh issues or the cap.',
      'Today is partial. The rolling window can include part of the preceding UTC date outside this calendar.'
    ],
    outage: false,
    missing: true,
    updated: publication.updated,
    changed: !!version && version !== publication.version
  }
  if (selected) {
    if (days.some((d) => d.day === selected)) result.selected = selected
    else result.changed = true
  }
  const status = db
    .query<
      { failures: number; checked: number | null; feed: string | null; retained: number | null },
      [string]
    >(
      'SELECT f.failures,f.checked,s.feed,CASE WHEN json_valid(f.posts) THEN json_array_length(f.posts) END AS retained FROM sources s LEFT JOIN feeds f ON f.url=s.feed WHERE s.url=?'
    )
    .get(url)
  if (status) {
    result.outage = status.failures > 0
    result.checked = status.checked ?? undefined
    result.missing = !status.feed
    if ((status.retained ?? 0) >= 20)
      result.coverage.push(
        'The linked feed has reached its 20-post cap. Older articles may be missing.'
      )
  }
  const counted = new Set<string>()
  const rows = db.query<
    { stamp: number; payload: string },
    [string, string, number, number, number]
  >(
    'SELECT d.stamp,a.payload FROM articles a CROSS JOIN positions i ON i.article=a.id JOIN discovery_dates d ON d.item=a.id WHERE a.source=? AND i.slot=(SELECT slot FROM publications WHERE version=?) AND d.stamp>=? AND d.stamp<=? AND (d.expires IS NULL OR d.expires>?) ORDER BY d.stamp DESC,i.id'
  )
  for (const { stamp, payload } of rows.iterate(url, publication.version, start, now, now)) {
    const {
      url: link,
      title,
      source,
      author,
      published,
      publisherUrl,
      articleId,
      expiresAt,
      kind
    }: Post = JSON.parse(payload)
    if (kind || !published || counted.has(link)) continue
    counted.add(link)
    result.name = source.name
    result.missing = false
    const day = days[Math.floor((stamp - start) / ms)]
    day.count++
    if (result.selected === day.day)
      result.rows.push({
        url: link,
        title,
        source,
        author,
        published,
        publisherUrl,
        articleId,
        expiresAt
      })
  }
  return result
}
