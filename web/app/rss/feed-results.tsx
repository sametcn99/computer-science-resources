import { gridViewClasses, resultsClasses } from '../result-classes'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Post } from '../../../shared/rss/posts'
import { pageSize } from '../shared'
import { FeedSponsor } from './feed-sponsor'
import { usePreferences } from '../store'
import { SourceStacks } from '../source-stacks'
import { useResultWindow } from '../use-result-window'

type Props = {
  posts: Post[]
  view: 'grid' | 'list' | 'compact'
  sponsor: boolean
  children: (post: Post) => ReactNode
}

export function FeedResults({ posts, view, sponsor, children }: Props) {
  const stacked = usePreferences((state) => state.stacked)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [hydrated, setHydrated] = useState(false)
  useLayoutEffect(() => setHydrated(true), [])
  const slots = useMemo(() => {
    const result: { start: number; rows: Post[] }[] = []
    for (let start = 0; start < posts.length; ) {
      let end = start + 1
      while (stacked && end < posts.length && posts[start].source.url === posts[end].source.url)
        end++
      if (expanded.has(posts[start].url)) {
        for (let i = start; i < end; i++) result.push({ start: i, rows: [posts[i]] })
      } else result.push({ start, rows: posts.slice(start, end) })
      start = end
    }
    return result
  }, [posts, expanded, stacked])
  // Keep short feeds in normal document flow, including their server-rendered links.
  const windowed = hydrated && slots.length > 2 * pageSize
  const { container, columns, margin, virtual, setFocused } = useResultWindow({
    slots,
    view,
    ready: windowed
  })
  const pending = useRef<string | null>(null)
  function expand(position: number) {
    const url = posts[position - 1].url
    pending.current = url
    setExpanded((previous) => new Set(previous).add(url))
  }
  useLayoutEffect(() => {
    if (!pending.current) return
    const card = container.current?.querySelector<HTMLElement>(
      '[data-post-url="' + CSS.escape(pending.current) + '"] h2 a'
    )
    if (card) {
      card.focus({ preventScroll: true })
      pending.current = null
    }
  })
  function renderSlot({ start, rows }: (typeof slots)[number]) {
    return (
      <SourceStacks
        key={rows[0].url}
        rows={rows}
        source={(post) => post.source.url}
        sourceUrl={(post) => post.source.url}
        label={(post) => post.source.name}
        title={(post) => post.title}
        description={(post) => post.summary}
        noun="posts"
        offset={start}
        onExpand={hydrated ? expand : undefined}
      >
        {children}
      </SourceStacks>
    )
  }
  // Attach the sponsor to a complete row, keeping article positions and cursors intact.
  function renderRange(start: number, end: number) {
    const cells = slots.slice(start, end).map(renderSlot)
    const after = Math.min(columns === 1 ? 3 : columns, slots.length)
    if (sponsor && start < after && after <= end)
      cells.splice(after - start, 0, <FeedSponsor key="sponsor" view={view} />)
    return cells
  }
  const className = view === 'grid' ? `${resultsClasses} ${gridViewClasses}` : resultsClasses
  return (
    // biome-ignore lint/a11y/useSemanticElements: One accessible list spans multiple measured presentation rows.
    <div
      ref={container}
      className={`feed-results [&[data-windowed=true]]:relative [&[data-windowed=true]]:[overflow-anchor:none]
        [&[data-view=list]]:gap-y-[9px] [&[data-view=compact]]:gap-y-[5px] [&[data-windowed=true]>ul]:absolute
        [&[data-windowed=true]>ul]:inset-[0_0_auto] ${view === 'grid' ? gridViewClasses : ''}`}
      data-view={view}
      data-windowed={windowed}
      role="list"
      aria-label="Articles"
      onFocus={(event) => {
        const row = event.target.closest<HTMLElement>('ul[data-index]')
        if (row) setFocused(Number(row.dataset.index))
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined)
      }}
      style={windowed ? { height: virtual.getTotalSize() } : undefined}
    >
      {windowed ? (
        virtual.getVirtualItems().map((item) => (
          <ul
            key={item.key}
            data-index={item.index}
            ref={virtual.measureElement}
            role="presentation"
            className={className}
            data-view={view}
            style={{ transform: 'translateY(' + (item.start - margin) + 'px)' }}
          >
            {renderRange(item.index * columns, (item.index + 1) * columns)}
          </ul>
        ))
      ) : (
        <ul role="presentation" className={className} data-view={view}>
          {renderRange(0, slots.length)}
        </ul>
      )}
    </div>
  )
}
