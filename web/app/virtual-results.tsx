import { gridViewClasses, resultsClasses } from './result-classes'
import { useEffect, useMemo, type Ref, useLayoutEffect, useRef, useState } from 'react'
import { useResultWindow } from './use-result-window'
import { ResultsSkeleton } from './skeleton'
import { ArrowUp } from 'lucide-react'
import { SourceStacks, entryTitle, resourceSource } from './source-stacks'
import { usePreferences } from './store'
import { Card } from './library'
import type { resourcePages } from './load-resource-rows'
import { pageSize, type Entry, type Section } from './shared'

type Props = {
  ref: Ref<() => void>
  rows: Entry[]
  total: number
  load: ReturnType<typeof resourcePages>
  offset: number
  sections: Section[]
  view: 'grid' | 'list'
}

export function VirtualResults({ ref, rows, total, load, offset, sections, view }: Props) {
  const stacked = usePreferences((state) => state.stacked)
  const pendingFocus = useRef<number | null>(null)
  const backwards = useRef(false)
  function expandStack(position: number) {
    setOpenStarts((previous) => new Set(previous).add(position - 1))
    backwards.current = false
    pendingFocus.current = position
  }
  useLayoutEffect(() => {
    const target = history.state?.returnCard
    if (!target || target.path !== location.href) return
    if (target.expanded?.length) setOpenStarts(new Set<number>(target.expanded))
  }, [])
  const [pages, setPages] = useState(() => new Map([[offset / pageSize, rows]]))
  const [runs, setRuns] = useState<[number, number][]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry reloads the layout index.
  useEffect(() => {
    if (!stacked || runs) return
    const controller = new AbortController()
    setFailed(false)
    load
      .runs(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRuns(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [stacked, runs, load, attempt])
  const [openStarts, setOpenStarts] = useState<Set<number>>(() => new Set())
  const ready = !stacked || !!runs
  const slots = useMemo(() => {
    const result: { start: number; length: number }[] = []
    const lengths = new Map<number, number>()
    for (const [first, length] of runs ?? []) {
      const start = Math.max(offset, first)
      if (first + length > start && !openStarts.has(start))
        lengths.set(start, first + length - start)
    }
    for (let start = offset; start < total; ) {
      const length = lengths.get(start) ?? 1
      result.push({ start, length })
      start += length
    }
    return result
  }, [runs, openStarts, offset, total])
  const { container, columns, margin, virtual, setFocused } = useResultWindow({
    slots,
    view,
    ready,
    offset,
    archive: true,
    ref
  })
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return
    const cell = container.current?.querySelector(
      '[aria-posinset="' +
        pendingFocus.current +
        '"], .source-stack[data-position="' +
        pendingFocus.current +
        '"]'
    )
    const controls = cell?.querySelectorAll<HTMLElement>('summary,a,button')
    if (!controls?.length) return
    controls[backwards.current ? controls.length - 1 : 0].focus({ preventScroll: true })
    pendingFocus.current = null
  })
  const items = virtual.getVirtualItems()
  const required = new Set<number>()
  for (const item of items) {
    for (const slot of slots.slice(item.index * columns, (item.index + 1) * columns)) {
      const last = slot.start + slot.length - 1
      for (
        let page = Math.floor(slot.start / pageSize);
        page <= Math.floor(last / pageSize);
        page++
      )
        required.add(page)
    }
  }
  const rangeKey = [...required].join(',')
  const requests = useRef(new Map<number, AbortController>())
  const wanted = useRef(new Set<number>())
  useEffect(() => {
    const pending = requests.current
    return () => {
      for (const controller of pending.values()) controller.abort()
      pending.clear()
    }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Check cached pages when the requested range changes or the user retries.
  useEffect(() => {
    if (!ready) return
    const visible = new Set(rangeKey ? rangeKey.split(',').map(Number) : [])
    wanted.current = visible
    for (const [index, controller] of requests.current) {
      if (!visible.has(index)) {
        controller.abort()
        requests.current.delete(index)
      }
    }
    setFailed(false)
    for (const index of visible) {
      if (pages.has(index) || requests.current.has(index)) continue
      const controller = new AbortController()
      requests.current.set(index, controller)
      load(index + 1, controller.signal)
        .then(({ rows }) => {
          if (controller.signal.aborted) return
          setPages((previous) => {
            const next = new Map(previous).set(index, rows)
            for (const key of next.keys())
              if (next.size > 12 && !wanted.current.has(key) && key !== offset / pageSize)
                next.delete(key)
            return next
          })
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true)
        })
        .finally(() => {
          if (requests.current.get(index) === controller) requests.current.delete(index)
        })
    }
  }, [rangeKey, ready, load, offset, attempt])
  return (
    <>
      {!ready && !failed && <ResultsSkeleton view={view} />}
      {/* biome-ignore lint/a11y/useValidAnchor: This skip link moves focus to its real fragment without leaving a stale scroll destination in history. */}
      <a
        className="skip [&:not(:focus)]:absolute [&:not(:focus)]:p-0 [&:not(:focus)]:-m-px [&:not(:focus)]:overflow-hidden
          [&:not(:focus)]:[clip-path:inset(50%)] [&:not(:focus)]:whitespace-nowrap [&:not(:focus)]:[border:0]
          [&:not(:focus)]:size-px [&:focus]:fixed [&:focus]:left-[14px] [&:focus]:top-[14px] [&:focus]:z-10
          [&:focus]:text-[black] [&:focus]:[background:var(--accent)] [&:focus]:p-[12px]"
        href="#archive-footer"
        onClick={(event) => {
          const footer = document.getElementById('archive-footer')
          if (footer) {
            event.preventDefault()
            footer.focus({ preventScroll: true })
            footer.scrollIntoView()
          }
        }}
      >
        Skip results and go to footer
      </a>
      <div
        className={`virtual-results [&.list]:gap-[9px] relative [overflow-anchor:none] [&>ul]:absolute [&>ul]:inset-[0_0_auto]
          ${view === 'grid' ? gridViewClasses : 'list'}`}
        data-expanded={[...openStarts].join(',')}
        ref={container}
        role="list"
        aria-label="Resources"
        style={{ height: virtual.getTotalSize() }}
        onKeyDown={(event) => {
          if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
          const target = event.target as HTMLElement
          const cell = target.closest<HTMLElement>(
            '.card[aria-posinset], .source-stack[data-position]'
          )
          if (!cell) return
          const controls = cell.querySelectorAll('summary,a,button')
          if (target !== controls[event.shiftKey ? 0 : controls.length - 1]) return
          const start = Number(cell.ariaPosInSet ?? cell.dataset.position) - 1
          const index = slots.findIndex((slot) => slot.start === start) + (event.shiftKey ? -1 : 1)
          const next = slots[index]
          if (!next) return
          const pos = next.start + 1
          if (
            event.currentTarget.querySelector(
              '[aria-posinset="' + pos + '"],.source-stack[data-position="' + pos + '"]'
            )
          )
            return
          // Keep focus on the current control until the adjacent measured row has loaded.
          if (failed) return
          event.preventDefault()
          backwards.current = event.shiftKey
          pendingFocus.current = pos
          virtual.scrollToIndex(Math.floor(index / columns), { align: 'auto', behavior: 'instant' })
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            pendingFocus.current = null
            setFocused(undefined)
          }
        }}
      >
        {items.map((item) => {
          const group = slots.slice(item.index * columns, (item.index + 1) * columns)
          return (
            <ul
              role="presentation"
              key={item.key}
              data-index={item.index}
              ref={virtual.measureElement}
              className={`${resultsClasses} ${view === 'grid' ? gridViewClasses : 'list'}`}
              onFocus={() => setFocused(item.index)}
              style={{ transform: 'translateY(' + (item.start - margin) + 'px)' }}
            >
              {group.map(({ start, length }) => {
                const members: Entry[] = []
                for (let index = start; index < start + length; index++) {
                  const row = pages.get(Math.floor(index / pageSize))?.[index % pageSize]
                  if (!row)
                    return (
                      <li
                        key={start}
                        className="skeleton skeleton-card block block-[12px] max-inline-full rounded-[5px] [background:var(--slate-5)]
                          [.skeleton-toolbar_&]:block-[34px] [.skeleton-toolbar_&]:rounded-[8px]
                          [.skeleton-results[data-skeleton-feed]_.skeleton-post-title_&]:block-[16px]
                          [.skeleton-identity>.skeleton+&]:mt-[8px] [.route-skeleton_.detail-actions_&]:block-[40px]
                          [.route-skeleton_.detail-actions_&]:rounded-[8px]
                          [.route-skeleton_.detail-actions_&]:[background:var(--slate-5)]
                          [.route-skeleton_.collection-intro_&]:my-[13px] motion-safe:animate-skeleton-pulse flex relative
                          flex-col min-w-0 [background:var(--slate-2)] p-[20px] [border:1px_solid_var(--line)] rounded-[13px]
                          [transition:background_0.15s,border-color_0.15s] [.list_&]:grid [.list_&]:grid-cols-[1fr_auto]
                          [.list_&]:gap-x-[20px] [.list_&]:p-[16px_60px_16px_18px] max-950:[.list_&]:flex
                          max-950:[.list_&]:p-[17px] [.skeleton-results_&]:pointer-events-none
                          [.skeleton-results[data-skeleton-feed=grid]_&]:pbe-[10px]
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:grid
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:grid-cols-[minmax(0,1fr)_auto]
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:[grid-template-areas:'source_details'_'title_details'_'summary_details']
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:items-center
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:gap-[5px_16px]
                          [.skeleton-results[data-skeleton-feed]:not(.grid-view)_&]:p-[12px_16px]
                          [.skeleton-results[data-skeleton-feed=compact]_&]:[grid-template-areas:'title_details'_'source_details']
                          [.skeleton-results[data-skeleton-feed=compact]_&]:gap-[3px_10px]
                          [.skeleton-results[data-skeleton-feed=compact]_&]:p-[7px_10px_7px_14px]
                          [.skeleton-results[data-skeleton-feed=compact]_&]:rounded-[8px]
                          max-700:[.skeleton-results[data-skeleton-feed=list]_&]:grid-cols-[minmax(0,1fr)]
                          max-700:[.skeleton-results[data-skeleton-feed=list]_&]:[grid-template-areas:'source'_'title'_'summary'_'details']
                          max-700:[.skeleton-results[data-skeleton-feed=compact]_&]:[grid-template-areas:'title_title'_'source_details']"
                        aria-hidden="true"
                        style={{ minHeight: view === 'grid' ? 220 : 128 }}
                      />
                    )
                  members.push(row)
                }
                return (
                  <SourceStacks
                    key={start}
                    rows={members}
                    source={resourceSource}
                    label={resourceSource}
                    title={entryTitle}
                    description={(row) => row.description}
                    noun="resources"
                    offset={start}
                    onExpand={expandStack}
                  >
                    {(row, i) => (
                      <Card
                        key={row.url}
                        row={row}
                        section={sections.find((s) => s.id === row.category)!}
                        position={start + i + 1}
                        size={total}
                      />
                    )}
                  </SourceStacks>
                )
              })}
            </ul>
          )
        })}
      </div>
      {failed && (
        <div
          className="empty text-center p-[80px_12px] [&_p]:m-[12px_0] [&_h2]:m-[12px_0] [&_a]:inline-flex [&_a]:text-(--accent)
            [&_button]:text-(--accent) [&_button]:font-[550] [&_button]:text-[13px] [&_button]:min-h-[32px]
            [&_button]:inline-flex [&_button:hover]:[text-decoration:underline] [&>:is(a,button)]:m-[0_10px]"
          role="alert"
        >
          Couldn’t load resources.{' '}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}
      <div className="results-end text-[13px] text-(--soft) text-center mt-[24px]">
        End of results · {total} resources
      </div>
      {virtual.range && virtual.range.startIndex > 3 && (
        <button
          type="button"
          className="return-top fixed right-[18px] bottom-[18px] [border:1px_solid_var(--slate-7)] rounded-[50%]
            [background:var(--slate-3)] [box-shadow:0_3px_12px_#0005] z-2 size-[42px] [&:hover]:text-(--accent)"
          aria-label="Back to filters"
          onClick={() => {
            const mode = document.querySelector<HTMLButtonElement>('.scroll-mode')
            mode?.focus({ preventScroll: true })
            window.scrollTo(0, 0)
            mode?.scrollIntoView({ block: 'nearest' })
          }}
        >
          <ArrowUp />
        </button>
      )}
    </>
  )
}
