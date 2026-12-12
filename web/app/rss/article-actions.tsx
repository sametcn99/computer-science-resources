'use client'
import { useEffect, useRef, useState } from 'react'
import { Share2, Bookmark, ArrowUpRight } from 'lucide-react'
import type { Post } from '../../../shared/rss/posts'
import { origin } from '../shared'
import { useReader } from './state'
import { notify } from '../notice'

export function report(post: Post, via: 'reader' | 'most_read' | 'homepage' | 'view') {
  if (!post.articleId) return
  const url = '/api/rss/events?' + new URLSearchParams({ id: post.articleId, via })
  try {
    if (!navigator.sendBeacon?.(url))
      void fetch(url, { method: 'POST', keepalive: true }).catch(() => {})
  } catch {
    /* Optional analytics. */
  }
}
async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    notify('Link copied')
  } catch {
    notify('Could not copy the link')
  }
}
export function Share({ post, compact = false }: { post: Post; compact?: boolean }) {
  async function share() {
    const url = origin + '/rss/post/' + post.articleId
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url })
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    await copy(url)
  }
  return (
    <button
      type="button"
      className="relative z-1 inline-flex items-center justify-center gap-2 min-h-8 min-w-8 hover:text-(--accent)"
      onClick={share}
      aria-label={'Share ' + post.title}
      title="Share"
    >
      <Share2 size={16} />
      {!compact && 'Share'}
    </button>
  )
}
export function Actions({ post }: { post: Post }) {
  const { saved, save, mark } = useReader()
  const [ready, setReady] = useState(false)
  const viewed = useRef('')
  useEffect(() => {
    useReader.persist?.rehydrate()
    setReady(true)
    if (viewed.current !== post.url) {
      viewed.current = post.url
      report(post, 'view')
    }
  }, [post])
  const marked = ready && saved.some((p) => p.url === post.url)
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-medium">
      <a
        href={'/go/' + post.articleId + '?via=detail'}
        onClick={() => mark([post.url], true)}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-3 text-(--slate-1)!"
      >
        Read original article <ArrowUpRight size={16} />
      </a>
      <button
        type="button"
        className="inline-flex gap-2 items-center min-h-9"
        disabled={!ready}
        aria-pressed={marked}
        onClick={() => save(post)}
      >
        <Bookmark size={16} fill={marked ? 'currentColor' : 'none'} />
        {marked ? 'Saved' : 'Save'}
      </button>
      <Share post={post} />
      <button
        type="button"
        className="min-h-9 text-(--soft) hover:underline"
        onClick={() => copy(post.publisherUrl ?? post.url)}
      >
        Copy original link
      </button>
    </div>
  )
}
