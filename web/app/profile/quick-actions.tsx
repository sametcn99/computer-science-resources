'use client'
import { Bookmark } from 'lucide-react'
import type { Post } from '../../../shared/rss/posts'
import { useReader } from '../rss/state'
import { Follow } from './follow'

export function PostButtons({ post, showFollow = true }: { post: Post; showFollow?: boolean }) {
  const saved = useReader((s) => s.saved.some((p) => p.url === post.url))
  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      {showFollow && !post.kind && <Follow name={post.source.name} url={post.source.url} compact />}
      <button
        type="button"
        title={saved ? 'Remove from saved posts' : 'Save post'}
        aria-label={'Save ' + post.title}
        aria-pressed={saved}
        className="inline-flex size-8 justify-center items-center rounded-lg text-(--soft) hover:text-(--accent) aria-pressed:text-(--accent) hover:bg-(--slate-3)"
        onClick={() => useReader.getState().save(post)}
      >
        <Bookmark aria-hidden="true" size={16} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
}
