'use client'
import { QueueButton } from '../profile/queue'
import { Organize, articleReference } from '../profile/organize'
import { Follow } from '../profile/follow'
import { useEffect, useReducer, useState } from 'react'
import {
  Library,
  ChartNoAxesColumn,
  ArrowRight,
  Share2,
  Link2,
  Bookmark,
  ArrowUpRight
} from 'lucide-react'
import type { Post } from '../../../shared/rss/posts'
import { origin } from '../shared'
import { useReader } from './state'
import { copyText } from '../notice'
import { report, activityEvent, type OpenTotal } from './events'

export function ArticleDetails({ post }: { post: Post }) {
  return (
    <a
      href={'/rss/post/' + post.articleId}
      aria-label={'Details for ' + post.title}
      title="Details"
      className="group/details relative z-1 inline-flex shrink-0 items-center justify-center gap-[7px] min-h-[32px]! px-[11px] rounded-[9px]
        [border:1px_solid_var(--mint-6)] bg-(--mint-3) text-(--mint-11) text-[12px] font-semibold leading-none
        hover:border-(--mint-8) hover:bg-(--mint-4) hover:text-(--mint-12) active:bg-(--mint-5)
        focus-visible:bg-(--mint-4) motion-safe:transition-colors motion-safe:duration-150
        [@media(pointer:coarse)]:min-h-[36px]! max-440:[.card_&]:size-[36px] max-440:[.card_&]:px-0"
    >
      <span className="max-440:[.card_&]:hidden">Details</span>
      <ArrowRight
        aria-hidden="true"
        className="size-[14px]! stroke-[2.2]! motion-safe:transition-transform motion-safe:group-hover/details:translate-x-[2px] motion-safe:group-focus-visible/details:translate-x-[2px]"
      />
    </a>
  )
}

export function Share({
  post,
  compact = false,
  onShared
}: {
  post: Post
  compact?: boolean
  onShared?: () => void
}) {
  function shared() {
    report(post, 'share')
    onShared?.()
  }
  async function share() {
    const url = post.kind ? origin + '/rss/post/' + post.articleId : (post.publisherUrl ?? post.url)
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url })
        shared()
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    if (await copyText(url, 'Article link copied')) shared()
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
export function Actions({
  post,
  resourceHref,
  initialActivity
}: {
  resourceHref: string | undefined
  post: Post
  initialActivity: { opens: number; saves: number; shares: number } | null
}) {
  const [activity, updateActivity] = useReducer(
    (current: typeof initialActivity, key: number | 'saves' | 'shares') =>
      current &&
      (typeof key === 'number'
        ? { ...current, opens: Math.max(current.opens, key) }
        : { ...current, [key]: current[key] + 1 }),
    initialActivity
  )
  const { saved, save, mark } = useReader()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    useReader.persist?.rehydrate()
    setReady(true)
    function update(event: Event) {
      const { article, opens } = (event as CustomEvent<OpenTotal>).detail
      if (article === post.articleId) updateActivity(opens)
    }
    window.addEventListener(activityEvent, update)
    return () => window.removeEventListener(activityEvent, update)
  }, [post.articleId])
  const marked = ready && saved.some((p) => p.url === post.url)
  return (
    <>
      {activity && (
        <div
          role="status"
          aria-label="Article activity since publication"
          aria-atomic="true"
          className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-(--soft) tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5">
            <ChartNoAxesColumn aria-hidden="true" className="size-[15px]! stroke-[2.5]!" />
            <strong className="text-(--slate-12) font-semibold">
              {activity.opens.toLocaleString('en-US')}
            </strong>
            {activity.opens === 1 ? 'open' : 'opens'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Bookmark aria-hidden="true" className="size-[15px]!" />
            <strong className="text-(--slate-12) font-semibold">
              {activity.saves.toLocaleString('en-US')}
            </strong>
            {activity.saves === 1 ? 'save' : 'saves'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Share2 aria-hidden="true" className="size-[15px]!" />
            <strong className="text-(--slate-12) font-semibold">
              {activity.shares.toLocaleString('en-US')}
            </strong>
            {activity.shares === 1 ? 'share' : 'shares'}
          </span>
          <span className="text-[12px]">Since publication</span>
        </div>
      )}
      <div className="grid grid-cols-[1fr_1fr_auto] [&>a]:col-span-full [&>a]:justify-center @min-[620px]:flex @min-[620px]:flex-wrap items-center gap-2 text-[13px] font-medium [&_button]:min-h-[44px] [&_button]:px-2 @min-[620px]:[&_button]:px-3 [&_button]:rounded-lg [&_button]:[border:1px_solid_var(--line)] [&_button:hover]:bg-(--slate-3)">
        <a
          href={'/go/' + post.articleId + '?via=detail'}
          onClick={(event) => {
            if (event.defaultPrevented) return
            mark([post.url], true)
            report(post, 'publisher')
          }}
          onAuxClick={(event) => {
            if (!event.defaultPrevented && event.button === 1) report(post, 'publisher')
          }}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-3 min-h-[44px] font-semibold text-(--slate-1)! hover:brightness-110"
        >
          Read original article <ArrowUpRight size={16} />
        </a>
        {!post.kind && <Follow name={post.source.name} url={post.source.url} />}
        {resourceHref && (
          <a
            href={resourceHref}
            title={'View ' + post.source.name + ' in the CSBuddy catalog'}
            className="inline-flex items-center gap-2 rounded-lg bg-(--mint-3) [border:1px_solid_var(--mint-6)] px-4 py-3 min-h-[44px] font-semibold text-(--mint-11)! hover:bg-(--mint-4) hover:border-(--mint-8) motion-safe:transition-colors"
          >
            <Library size={16} aria-hidden="true" /> View resource
          </a>
        )}
        <button
          type="button"
          className="inline-flex gap-2 items-center min-h-9"
          disabled={!ready}
          aria-pressed={marked}
          onClick={() => {
            save(post)
            if (!marked) updateActivity('saves')
          }}
        >
          <Bookmark size={16} fill={marked ? 'currentColor' : 'none'} />
          {marked ? 'Saved' : 'Save'}
        </button>
        {!post.kind && <QueueButton post={post} label />}
        <Organize item={articleReference(post)} label />
        <Share post={post} onShared={() => updateActivity('shares')} />
        <button
          type="button"
          className="gap-2 text-(--soft) hover:text-(--accent)"
          onClick={() => copyText(post.publisherUrl ?? post.url, 'Original link copied')}
        >
          <Link2 size={16} /> Copy <span className="max-440:hidden">original</span> link
        </button>
      </div>
    </>
  )
}
