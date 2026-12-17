import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, Layers } from 'lucide-react'
import { sourceHost } from '../../shared/source-runs'
import { NewResource } from './new-resource'
import { Mark } from './mark'
import { usePreferences } from './store'
import type { Entry } from './shared'

export function resourceSource(row: Entry) {
  return sourceHost(row.url)
}

function StackMeta({
  rows,
  noun,
  active
}: {
  rows: { url: string }[]
  noun: string
  active: number
}) {
  const count = rows.length
  return (
    <span
      className="stack-meta flex items-center gap-[8px] wrap-anywhere mt-auto text-[13px] text-(--soft) flex-wrap [&_svg]:w-[16px]
        [.rss_.results[data-view=compact]_&]:[grid-area:details] [.rss_.results[data-view=compact]_&]:m-0
        [.rss_.results[data-view=compact]_&]:gap-[5px] [.rss_.results[data-view=compact]_&]:text-[12px]
        [.rss_.results[data-view=compact]_&]:min-h-[32px] [.rss_.results[data-view=compact]_&]:whitespace-nowrap
        [.rss_.results[data-view=compact]_&_svg]:size-[14px]"
    >
      <Layers />
      {count} {noun}
      {count <= 5 && (
        <span
          className="stack-dots inline-flex items-center gap-[4px] [&>span]:rounded-[999px] [&>span]:[background:var(--slate-8)]
            [&>span]:size-[5px] [&>[data-active=true]]:w-[22px] [&>[data-active=true]]:overflow-hidden
            [&>[data-active=true]]:[background:var(--mint-6)] motion-reduce:[&>[data-active=true]]:[background:var(--accent)]
            motion-safe:[&>span]:[transition:width_180ms_ease,background-color_180ms]"
          aria-hidden="true"
        >
          {rows.map((row, position) => (
            <span key={row.url} data-active={active === position}>
              {active === position && (
                <span className="stack-dot-fill block h-full [background:var(--accent)] transform-[scaleX(0)] origin-[left]" />
              )}
            </span>
          ))}
        </span>
      )}
      <span
        className="stack-hint ml-auto opacity-[0] text-(--accent) [.source-stack_summary:is(:hover,:focus-visible)_&]:opacity-[1]
          [.rss_.results[data-view=compact]_&]:absolute [.rss_.results[data-view=compact]_&]:bottom-[calc(100%-2px)]
          [.rss_.results[data-view=compact]_&]:right-[6px] [.rss_.results[data-view=compact]_&]:p-[2px_7px]
          [.rss_.results[data-view=compact]_&]:[border:1px_solid_var(--line)] [.rss_.results[data-view=compact]_&]:rounded-[5px]
          [.rss_.results[data-view=compact]_&]:[background:var(--slate-2)]
          [.rss_.results[data-view=compact]_&]:pointer-events-none [.rss_.results[data-view=compact]_&]:z-1"
      >
        Click to expand
      </span>
    </span>
  )
}

export function usePreviewRotation<T extends HTMLElement = HTMLSpanElement>(count: number) {
  const element = useRef<T>(null)
  const [index, setIndex] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: Each new preview gets a fresh playback clock.
  useEffect(() => {
    const preview = element.current!
    const trigger = preview.closest('summary, a')!
    const details = trigger.closest('details')
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    // The same playback clock drives the fill and advances the preview.
    // Larger stacks keep rotating with no visible progress indicator.
    const fill = trigger.querySelector('.stack-dot-fill')
    const playback = new Animation(
      new KeyframeEffect(fill, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: 2200,
        fill: 'both'
      }),
      document.timeline
    )
    playback.onfinish = () => setIndex((current) => (current + 1) % count)
    let visible = false
    let stopped = false
    function refresh() {
      if (trigger.matches(':focus-visible')) stopped = true
      if (playback.playState === 'finished') return
      if (
        visible &&
        !stopped &&
        !document.hidden &&
        !motion.matches &&
        !details?.open &&
        !trigger.matches(':hover, :focus-within')
      )
        playback.play()
      else playback.pause()
    }
    playback.pause()
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      refresh()
    })
    observer.observe(preview)
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout']
    for (const event of events) trigger.addEventListener(event, refresh)
    details?.addEventListener('toggle', refresh)
    document.addEventListener('visibilitychange', refresh)
    motion.addEventListener('change', refresh)
    return () => {
      playback.onfinish = null
      playback.cancel()
      observer.disconnect()
      for (const event of events) trigger.removeEventListener(event, refresh)
      details?.removeEventListener('toggle', refresh)
      document.removeEventListener('visibilitychange', refresh)
      motion.removeEventListener('change', refresh)
    }
  }, [count, index])
  const active = index % count
  return { element, active }
}

function StackPreview<T extends { url: string }>({
  rows,
  title,
  description,
  noun
}: {
  rows: T[]
  title: (row: T) => string
  description: (row: T) => string
  noun: string
}) {
  const { element, active } = usePreviewRotation(rows.length)
  const row = rows[active]
  return (
    <>
      <span
        ref={element}
        className="stack-preview [.rss_.results[data-view=compact]_&]:[grid-area:title] [.rss_.results[data-view=compact]_&]:min-w-0"
        aria-hidden="true"
      >
        <span
          key={row.url}
          className="stack-preview-copy grid gap-[6px] [&>*]:leading-[1.4] [&>*]:h-[2.8em] [&>*]:wrap-anywhere [&>*]:line-clamp-2
            [&>span]:text-[13px] [&>span]:text-(--soft) motion-safe:animate-stack-preview-in
            [.rss_.results[data-view=compact]_&]:gap-0 [.rss_.results[data-view=compact]_&>*]:block
            [.rss_.results[data-view=compact]_&>*]:h-auto [.rss_.results[data-view=compact]_&>*]:whitespace-nowrap
            [.rss_.results[data-view=compact]_&>*]:text-ellipsis [.rss_.results[data-view=compact]_&>strong]:font-[620]
            [.rss_.results[data-view=compact]_&>strong]:tracking-[-0.35px] [.rss_.results[data-view=compact]_&>span]:h-[1.4em]
            [.rss_.results[data-view=compact]_&>span]:text-[12px]"
        >
          <strong className="max-440:[.rss_&]:block max-440:[.rss_&]:h-auto max-440:[.rss_&]:truncate">
            {title(row)}
            {'addedAt' in row && typeof row.addedAt === 'string' && (
              <NewResource addedAt={row.addedAt} />
            )}
          </strong>
          <span>{description(row)}</span>
        </span>
      </span>
      <StackMeta rows={rows} noun={noun} active={active} />
    </>
  )
}

export function SourceStacks<T extends { url: string }>({
  rows,
  source,
  label,
  title,
  description,
  noun,
  children,
  compact,
  stacks,
  offset,
  onExpand,
  publisherControl,
  sourceUrl = (row) => row.url
}: {
  rows: T[]
  source: (row: T) => string
  label: (row: T) => string
  title: (row: T) => string
  description: (row: T) => string
  noun: string
  compact?: (row: T) => ReactNode
  children: (row: T, index: number) => ReactNode
  publisherControl?: (row: T) => ReactNode
  sourceUrl?: (row: T) => string
  onExpand?: (position: number) => void
  stacks?: Record<number, number>
  offset?: number
}) {
  const stacked = usePreferences((state) => state.stacked)
  const [opened, setOpened] = useState<Set<string>>(() => new Set())
  if (!stacked) return rows.map(children)
  const items: ReactNode[] = []
  for (let start = 0; start < rows.length; ) {
    const first = rows[start]
    let end = start + (stacks?.[start] ?? 1)
    if (!stacks) {
      const key = source(first)
      while (end < rows.length && source(rows[end]) === key) end++
    }
    if (end === start + 1) items.push(children(first, start))
    else {
      const name = label(first)
      const groupStart = start
      const members = rows.slice(start, end)
      const summaryOnly = compact && members.length > 5 && !opened.has(first.url)
      items.push(
        <li
          className="source-stack relative min-w-0 [list-style:none] pb-[8px] [&_details]:h-full [&_summary]:relative [&_summary]:flex
            [&_summary]:flex-col [&_summary]:gap-[12px] [&_summary]:h-full [&_summary]:min-h-[96px] [&_summary]:p-[16px_20px]
            [&_summary]:[background:var(--slate-2)] [&_summary]:[border:1px_solid_var(--line)] [&_summary]:rounded-[13px]
            [&_summary]:[box-shadow:0_5px_0_-2px_var(--slate-4),0_6px_0_-2px_var(--line),0_10px_0_-4px_var(--slate-3),0_11px_0_-4px_var(--line)]
            [&_summary]:cursor-pointer [&_summary::-webkit-details-marker]:hidden
            [&_summary:is(:hover,:focus-visible)]:border-(--accent) [.results_&:has(>details[open])]:contents
            [&_details[open]]:contents [&_details[open]::details-content]:contents [&_details[open]_summary]:hidden
            [&:has(details[open])]:pb-0 [.rss_.results[data-view=compact]_&_details:not([open])_summary]:grid
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:grid-cols-[minmax(0,1fr)_auto]
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:[grid-template-areas:'source_details'_'title_details']
            max-700:[.rss_.results[data-view=compact]_&_details:not([open])_summary]:[grid-template-areas:'source_details'_'title_title']
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:gap-[3px_16px]
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:p-[10px_16px]
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:items-center
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:h-auto
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:min-h-0
            [.rss_.results[data-view=compact]_&_details:not([open])_summary]:[box-shadow:0_3px_0_-1px_var(--slate-4)]
            [.rss_.results[data-view=compact]_&]:pb-0"
          key={first.url}
          data-position={offset === undefined ? undefined : offset + start + 1}
        >
          <details
            onToggle={({ currentTarget }) => {
              if (summaryOnly && currentTarget.open)
                flushSync(() => setOpened((previous) => new Set(previous).add(first.url)))
              if (currentTarget.dataset.restore) {
                delete currentTarget.dataset.restore
                return
              }
              if (currentTarget.open && onExpand) {
                onExpand((offset ?? 0) + groupStart + 1)
                return
              }
              if (
                currentTarget.open &&
                (document.activeElement === document.body ||
                  document.activeElement === currentTarget.firstElementChild)
              ) {
                currentTarget
                  .querySelector<HTMLAnchorElement>('.stack-members a')
                  ?.focus({ preventScroll: true })
              }
            }}
          >
            <summary aria-label={name + ', ' + (end - start) + ' ' + noun}>
              <span
                className="stack-source [.rss_&]:pr-9 [.rss_.results[data-view=compact]_&]:pr-0 [.rss_.results[data-view=compact]_&]:pl-8 flex items-center gap-[8px] wrap-anywhere font-semibold [&>svg:last-child]:w-[16px]
                  [&>svg:last-child]:ml-auto [&>svg:last-child]:shrink-0 [.rss_.results[data-view=compact]_&]:[grid-area:source]
                  [.rss_.results[data-view=compact]_&]:text-(--soft) [.rss_.results[data-view=compact]_&]:gap-[7px]
                  [.rss_.results[data-view=compact]_&]:min-h-[18px] [.rss_.results[data-view=compact]_&]:text-[12px]
                  [.rss_.results[data-view=compact]_&]:min-w-0
                  [.rss_.results[data-view=compact]_&_:is(.brand,.initial)]:size-[22px]
                  [.rss_.results[data-view=compact]_&_:is(.brand,.initial)]:text-[13px]
                  [.rss_.results[data-view=compact]_&>svg:last-child]:hidden"
              >
                <Mark row={{ name, url: sourceUrl(first) }} />
                <span className="[.rss_.results[data-view=compact]_&]:truncate">{name}</span>
                <ChevronDown />
              </span>
              <StackPreview rows={members} title={title} description={description} noun={noun} />
            </summary>
            {!onExpand && (
              <ul
                className="stack-members [.source-stack_details[open]>&]:contents [list-style:none] grid
                  grid-cols-[repeat(var(--columns,1),minmax(0,1fr))] gap-[12px] mt-[12px]
                  [.rss_.results[data-view=compact]_&]:gap-[5px] [.rss_.results[data-view=compact]_&]:m-0"
              >
                {members.map((row, i) => (summaryOnly ? compact(row) : children(row, start + i)))}
              </ul>
            )}
          </details>
          {publisherControl && (
            <div className="absolute right-[14px] top-[16px] [.source-stack:has(>details[open])_&]:hidden [.results[data-view=compact]_&]:top-[6px] [.results[data-view=compact]_&]:right-auto [.results[data-view=compact]_&]:left-[9px]">
              {publisherControl(first)}
            </div>
          )}
        </li>
      )
    }
    start = end
  }
  return items
}

export const entryTitle = (row: Entry) => row.name
