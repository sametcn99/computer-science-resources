'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Share2, Link2, Bookmark, ArrowUpRight } from 'lucide-react'
import type { Post } from '../../../shared/rss/posts'
import { origin } from '../shared'
import { useReader } from './state'
import { copyText } from '../notice'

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
export function ArticleDetails({ post }: { post: Post }) {
  return (
    <a
      href={'/rss/post/' + post.articleId}
      aria-label={'Details for ' + post.title}
      className="group/details relative z-1 inline-flex shrink-0 items-center justify-center gap-[7px] min-h-[32px]! px-[11px] rounded-[9px]
        [border:1px_solid_var(--mint-6)] bg-(--mint-3) text-(--mint-11) text-[12px] font-semibold leading-none
        hover:border-(--mint-8) hover:bg-(--mint-4) hover:text-(--mint-12) active:bg-(--mint-5)
        focus-visible:bg-(--mint-4) motion-safe:transition-colors motion-safe:duration-150
        [@media(pointer:coarse)]:min-h-[36px]!"
    >
      Details
      <ArrowRight
        aria-hidden="true"
        className="size-[14px]! stroke-[2.2]! motion-safe:transition-transform motion-safe:group-hover/details:translate-x-[2px] motion-safe:group-focus-visible/details:translate-x-[2px]"
      />
    </a>
  )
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
    await copyText(url, 'Article link copied')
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
    <div className="grid grid-cols-[1fr_1fr_auto] [&>a]:col-span-full [&>a]:justify-center @min-[620px]:flex @min-[620px]:flex-wrap items-center gap-2 text-[13px] font-medium [&_button]:min-h-[44px] [&_button]:px-2 @min-[620px]:[&_button]:px-3 [&_button]:rounded-lg [&_button]:[border:1px_solid_var(--line)] [&_button:hover]:bg-(--slate-3)">
      <a
        href={'/go/' + post.articleId + '?via=detail'}
        onClick={() => mark([post.url], true)}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-3 min-h-[44px] font-semibold text-(--slate-1)! hover:brightness-110"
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
        className="gap-2 text-(--soft) hover:text-(--accent)"
        onClick={() => copyText(post.publisherUrl ?? post.url, 'Original link copied')}
      >
        <Link2 size={16} /> Copy <span className="max-440:hidden">original</span> link
      </button>
    </div>
  )
}
