import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Layers } from 'lucide-react'
import { Mark } from './mark'
import { usePreferences } from './store'
import type { Entry } from './shared'

export function resourceSource(row: Entry) {
  return new URL(row.url).hostname.replace(/^www\./, '')
}

function StackMeta({
  rows,
  noun,
  active
}: {
  rows: { url: string }[]
  noun: string
  active?: number
}) {
  const count = rows.length
  return (
    <span className="stack-meta">
      <Layers />
      {count} {noun}
      {active !== undefined && count <= 5 && (
        <span className="stack-dots" aria-hidden="true">
          {rows.map((row, position) => (
            <span key={row.url} data-active={active === position}>
              {active === position && <span className="stack-dot-fill" />}
            </span>
          ))}
        </span>
      )}
      <span className="stack-hint">Click to expand</span>
    </span>
  )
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
  const element = useRef<HTMLSpanElement>(null)
  const [index, setIndex] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: Each new preview gets a fresh playback clock.
  useEffect(() => {
    const preview = element.current!
    const summary = preview.closest('summary')!
    const details = summary.parentElement as HTMLDetailsElement
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    // The same playback clock drives the fill and advances the preview.
    // Larger stacks keep rotating with no visible progress indicator.
    const fill = summary.querySelector('.stack-dot-fill')
    const playback = new Animation(
      new KeyframeEffect(fill, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: 2200,
        fill: 'both'
      }),
      document.timeline
    )
    playback.onfinish = () => setIndex((current) => (current + 1) % rows.length)
    let visible = false
    function refresh() {
      if (playback.playState === 'finished') return
      if (
        visible &&
        !document.hidden &&
        !motion.matches &&
        !details.open &&
        !summary.matches(':hover, :focus-within')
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
    for (const event of events) summary.addEventListener(event, refresh)
    details.addEventListener('toggle', refresh)
    document.addEventListener('visibilitychange', refresh)
    motion.addEventListener('change', refresh)
    return () => {
      playback.onfinish = null
      playback.cancel()
      observer.disconnect()
      for (const event of events) summary.removeEventListener(event, refresh)
      details.removeEventListener('toggle', refresh)
      document.removeEventListener('visibilitychange', refresh)
      motion.removeEventListener('change', refresh)
    }
  }, [rows.length, index])
  const active = index % rows.length
  const row = rows[active]
  return (
    <>
      <span ref={element} className="stack-preview" aria-hidden="true">
        <span key={row.url} className="stack-preview-copy">
          <strong>{title(row)}</strong>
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
  grid,
  noun,
  children,
  offset,
  expanded,
  onExpand,
  sourceUrl = (row) => row.url
}: {
  rows: T[]
  source: (row: T) => string
  label: (row: T) => string
  title: (row: T) => string
  description: (row: T) => string
  grid: boolean
  noun: string
  children: (row: T, index: number) => ReactNode
  sourceUrl?: (row: T) => string
  expanded?: ReadonlySet<string>
  onExpand?: (urls: string[], position: number) => void
  offset?: number
}) {
  const stacked = usePreferences((state) => state.stacked)
  if (!stacked) return rows.map(children)
  const items: ReactNode[] = []
  for (let start = 0; start < rows.length; ) {
    const first = rows[start]
    const key = source(first)
    let end = start + 1
    if (!expanded?.has(first.url)) {
      while (end < rows.length && !expanded?.has(rows[end].url) && source(rows[end]) === key) end++
    }
    if (end === start + 1) items.push(children(first, start))
    else {
      const name = label(first)
      const groupStart = start
      const members = rows.slice(start, end)
      items.push(
        <li
          className="source-stack"
          key={first.url}
          data-position={offset === undefined ? undefined : offset + start + 1}
        >
          <details
            onToggle={({ currentTarget }) => {
              if (currentTarget.open && onExpand) {
                onExpand(
                  members.map((row) => row.url),
                  (offset ?? 0) + groupStart + 1
                )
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
              <span className="stack-source">
                <Mark row={{ name, url: sourceUrl(first) }} />
                {name}
                <ChevronDown />
              </span>
              <span className="stack-first-title">{title(first)}</span>
              {grid ? (
                <StackPreview rows={members} title={title} description={description} noun={noun} />
              ) : (
                <StackMeta rows={members} noun={noun} />
              )}
            </summary>
            <ul className="stack-members">{members.map((row, i) => children(row, start + i))}</ul>
          </details>
        </li>
      )
    }
    start = end
  }
  return items
}

export const entryTitle = (row: Entry) => row.name
