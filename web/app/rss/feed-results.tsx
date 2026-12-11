import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Post } from '../../../shared/rss/posts'
import { ArrowUpRight } from 'lucide-react'
import { pageSize, rssSponsorPath, siteName } from '../shared'
import { SiteLink } from '../navigation'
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
    if (sponsor && result.length) {
      const index = Math.min(3, result.length)
      // Keep virtual scroll anchors ordered without consuming an article position.
      result.splice(index, 0, { start: result[index - 1].start + 0.5, rows: [] })
    }
    return result
  }, [posts, expanded, stacked, sponsor])
  // Keep short feeds in normal document flow, including their server-rendered links.
  const windowed = hydrated && slots.length > 2 * pageSize + Number(sponsor)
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
    if (!rows.length)
      return (
        <li key="sponsor" className="card feed-sponsor">
          <div className="resource">
            <span className="initial" aria-hidden="true">
              CS
            </span>
            <strong>{siteName} · Sponsored</strong>
          </div>
          <h2>
            <SiteLink href={rssSponsorPath}>
              Sponsor this spot <ArrowUpRight aria-hidden="true" />
            </SiteLink>
          </h2>
          {view !== 'compact' && <p>Feature your project in the CSBuddy feed.</p>}
        </li>
      )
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
  const className = view === 'grid' ? 'results grid' : 'results'
  return (
    // biome-ignore lint/a11y/useSemanticElements: One accessible list spans multiple measured presentation rows.
    <div
      ref={container}
      className={'feed-results ' + (view === 'grid' ? 'grid' : '')}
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
            {slots.slice(item.index * columns, (item.index + 1) * columns).map(renderSlot)}
          </ul>
        ))
      ) : (
        <ul role="presentation" className={className} data-view={view}>
          {slots.map(renderSlot)}
        </ul>
      )}
    </div>
  )
}
