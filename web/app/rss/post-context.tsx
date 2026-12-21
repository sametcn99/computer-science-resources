import { parseUrl } from '../browser-url'
import type { Post } from '../../../shared/rss/posts'

export function PostContext({ post }: { post: Post }) {
  const { discussion, tag } = post
  if (typeof tag === 'string' && tag) return <span>{tag}</span>
  if (!discussion || !Number.isSafeInteger(discussion.id) || discussion.id <= 0) return null
  const { url, label, points, comments } = discussion
  if (typeof label !== 'string' || typeof url !== 'string' || parseUrl(url)?.protocol !== 'https:')
    return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="relative z-1 hover:text-(--accent) hover:underline"
    >
      {label}
      {Number.isSafeInteger(points) && ' · ' + points + (points === 1 ? ' point' : ' points')}
      {Number.isSafeInteger(comments) &&
        ' · ' + comments + (comments === 1 ? ' comment' : ' comments')}
    </a>
  )
}
