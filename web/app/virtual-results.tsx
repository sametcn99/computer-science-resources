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
  function expandStack(position: number) {
    setOpenStarts((previous) => new Set(previous).add(position - 1))
    pendingFocus.current = position
  }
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
    container.current
      ?.querySelector<HTMLAnchorElement>('.card[aria-posinset="' + pendingFocus.current + '"] a')
      ?.focus({ preventScroll: true })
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
        className="skip"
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
        className={'virtual-results ' + view}
        ref={container}
        role="list"
        aria-label="Resources"
        style={{ height: virtual.getTotalSize() }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined)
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
              className={'results ' + view}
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
                        className="skeleton skeleton-card"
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
        <div className="empty" role="alert">
          Couldn’t load resources.{' '}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}
      <div className="results-end">End of results · {total} resources</div>
      {virtual.range && virtual.range.startIndex > 3 && (
        <button
          type="button"
          className="return-top"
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
