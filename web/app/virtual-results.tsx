import { useEffect, type Ref, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/react-virtual'
import { ArrowUp } from 'lucide-react'
import { Card } from './library'
import { rememberPosition } from './archive-position'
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
  const container = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ columns: 1, width: 0, margin: 0, gap: 0 })
  const { columns, width, margin, gap } = layout
  const [focusFirst, setFocusFirst] = useState(false)
  const [focused, setFocused] = useState<number>()
  const anchor = useRef<{ index: number; top: number } | null>(null)
  const virtual = useWindowVirtualizer<HTMLUListElement>({
    count: Math.ceil((total - offset) / columns),
    enabled: width > 0,
    useFlushSync: false,
    estimateSize: () => (view === 'grid' ? 220 : 128),
    scrollMargin: margin,
    gap,
    overscan: 4,
    rangeExtractor(range) {
      const indices = defaultRangeExtractor(range)
      if (focusFirst && indices[0] !== 0) indices.unshift(0)
      // Keep a keyboard user's focused control mounted even during a long wheel scroll.
      if (focused !== undefined && focused < range.count && !indices.includes(focused))
        return [...indices, focused].sort((a, b) => a - b)
      return indices
    }
  })
  useLayoutEffect(() => {
    const element = container.current!
    if (!width) anchor.current = history.state?.archivePosition
    function resize() {
      const style = getComputedStyle(element)
      const columns = Number(style.getPropertyValue('--columns')) || 1
      const width = element.clientWidth
      const margin = element.getBoundingClientRect().top + window.scrollY
      const gap = parseFloat(style.rowGap)
      if (layout.width && (layout.width !== width || layout.columns !== columns)) {
        const top = document.querySelector('header')!.getBoundingClientRect().bottom
        const item = virtual.getVirtualItemForOffset(scrollY + top)
        if (item && scrollY > layout.margin - top) {
          anchor.current = {
            index: offset + item.index * layout.columns,
            top: item.start - scrollY
          }
        }
      }
      setLayout((prev) =>
        prev.width === width &&
        prev.margin === margin &&
        prev.columns === columns &&
        prev.gap === gap
          ? prev
          : { columns, width, margin, gap }
      )
    }
    function reachFooter(event: KeyboardEvent) {
      if (
        !width ||
        event.key !== 'End' ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return
      const target = event.target
      if (
        (target instanceof HTMLElement && target.isContentEditable) ||
        (target instanceof Element &&
          target.closest(
            'input, textarea, select, [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="tablist"]'
          ))
      )
        return
      event.preventDefault()
      // Jump to the final rows so native keyboard scrolling cannot request pages on the way.
      virtual.scrollToIndex(virtual.options.count - 1, {
        align: 'end',
        behavior: 'instant',
        onSettled(reached) {
          if (reached)
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
        }
      })
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    observer.observe(element.parentElement!)
    window.addEventListener('resize', resize)
    window.addEventListener('pagehide', rememberPosition)
    window.addEventListener('keydown', reachFooter)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pagehide', rememberPosition)
      window.removeEventListener('keydown', reachFooter)
    }
  }, [layout, offset, virtual, width])
  useLayoutEffect(() => {
    if (!width) return
    virtual.measure()
    container.current!.querySelectorAll<HTMLUListElement>('ul').forEach((row) => {
      virtual.resizeItem(Number(row.dataset.index), row.offsetHeight)
    })
    const saved = anchor.current
    anchor.current = null
    if (saved && saved.index >= offset && saved.index < total) {
      if (history.state?.archivePosition)
        history.replaceState({ ...history.state, archivePosition: null }, '')
      const index = Math.floor((saved.index - offset) / columns)
      virtual.scrollToIndex(index, {
        align: 'start',
        onSettled(ok) {
          // A new scroll gesture must take precedence over restoration.
          const row = container.current?.querySelector('[data-index="' + index + '"]')
          if (ok && row && Math.abs(row.getBoundingClientRect().top) < 2)
            window.scrollBy(0, -saved.top)
        }
      })
    }
  }, [width, columns, virtual, offset, total])
  useImperativeHandle(ref, () => () => setFocusFirst(true), [])
  useLayoutEffect(() => {
    if (!focusFirst || !width) return
    const link = container.current!.querySelector<HTMLAnchorElement>('[data-index="0"] .resource a')
    window.scrollTo(0, 0)
    link?.focus({ preventScroll: true })
    link?.scrollIntoView({ block: 'nearest' })
    setFocusFirst(false)
  }, [focusFirst, width])
  const items = virtual.getVirtualItems()
  const [pages, setPages] = useState(() => new Map([[offset / pageSize, rows]]))
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const required = new Set<number>()
  for (const item of items) {
    const start = offset + item.index * columns
    required.add(Math.floor(start / pageSize))
    required.add(Math.floor(Math.min(total - 1, start + columns - 1) / pageSize))
  }
  const rangeKey = [...required].join(',')
  // Fetch only windows around visible rows, even after End or a restored deep scroll.
  // biome-ignore lint/correctness/useExhaustiveDependencies: Read the page cache once per range. Retry refetches missing pages.
  useEffect(() => {
    if (!rangeKey) return
    const visible = rangeKey.split(',').map(Number)
    const controller = new AbortController()
    setFailed(false)
    for (const index of visible) {
      if (pages.has(index)) continue
      load(index + 1, controller.signal)
        .then(({ rows }) => {
          if (controller.signal.aborted) return
          setPages((prev) => {
            const next = new Map(prev)
            next.set(index, rows)
            for (const key of next.keys())
              if (next.size > 12 && !visible.includes(key) && key !== offset / pageSize)
                next.delete(key)
            return next
          })
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true)
        })
    }
    return () => controller.abort()
  }, [rangeKey, load, offset, attempt])
  function rowAt(index: number) {
    return pages.get(Math.floor(index / pageSize))?.[index % pageSize]
  }

  return (
    <>
      <a className="skip" href="#archive-footer">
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
          const start = offset + item.index * columns
          const group = Array.from({ length: Math.min(columns, total - start) }, (_, i) =>
            rowAt(start + i)
          )
          if (group.some((row) => !row))
            return (
              <div
                key={item.key}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: item.start - margin,
                  height: item.size,
                  width: '100%'
                }}
              >
                <div className="skeleton" style={{ height: '100%' }} />
              </div>
            )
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
              {group.map(
                (row, i) =>
                  row && (
                    <Card
                      key={row.url}
                      row={row}
                      section={sections.find((s) => s.id === row.category)!}
                      position={start + i + 1}
                      size={total}
                    />
                  )
              )}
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
