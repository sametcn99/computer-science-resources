import { groupRows, type StoryReason } from '../../../shared/rss/stories'
import type { Post } from '../../../shared/rss/posts'
import { visibility } from '../discovery/library'
import type { Settings } from '../profile/local'

export type FeedKey = [
  position: number,
  url: string,
  source?: string,
  story?: number | null,
  reason?: StoryReason | null,
  title?: string,
  author?: string | null,
  expires?: number | null
]
export type Copy = { post: Post; reason: StoryReason }
export function visibleKeys(
  rows: FeedKey[],
  read?: Set<string>,
  prefs?: Settings,
  now = Date.now()
) {
  const rule = prefs && visibility(prefs, now)
  return rows.filter(
    ([, url, source, , , title, author, expires]) =>
      !read?.has(url) &&
      (!expires || expires > now) &&
      (!rule ||
        rule.visible({
          url,
          source: { url: source!, name: '', topic: '' },
          title: title ?? '',
          author: author ?? undefined
        }))
  )
}
export function storyGroups(rows: FeedKey[]) {
  return groupRows(rows, (row) => row[3] ?? undefined)
}
