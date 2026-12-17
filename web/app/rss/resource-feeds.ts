import config from '../../../data/rss/sources.json'
import { runtime } from '../../../shared/runtime/database'

type FeedStatus = { checked: number; success: number; failures: number }
type ResourceFeed = Partial<FeedStatus> & { feed?: string }

const pinned = new Map(config.pins.map(({ url, feedUrl }) => [url, { feed: feedUrl }]))

// Publishing a post and having a feed are separate. A quiet feed can still
// be followed. Only expose curated endpoints for subscription exports.
export function resourceFeeds(db = runtime()) {
  const feeds = new Map<string, ResourceFeed>(pinned)
  const rows = db?.query<FeedStatus & { url: string }, []>(`
    SELECT s.url, f.checked, f.success, f.failures
    FROM sources s JOIN feeds f ON f.url=s.feed
  `)
  if (rows)
    for (const { url, ...status } of rows.iterate()) {
      if (status.success > 0 || feeds.has(url)) feeds.set(url, { ...feeds.get(url), ...status })
    }
  for (const url of config.catalogOnly) feeds.delete(url)
  return feeds
}
