import { groupedLength } from '../../../shared/source-runs'
import type { Post } from '../../../shared/rss/posts'

// Reserve one grid cell for the sponsor across all loaded batches. The reader
// retains the complete cursor response, including the next article or group.
export function gridPosts(posts: Post[], loaded: number, stacked: boolean) {
  const capacity = loaded - 1
  const end = stacked ? groupedLength(posts, capacity, (post) => post.source.url) : capacity
  return posts.slice(0, end)
}
