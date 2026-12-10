import { type Ref, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/react-virtual'
import { ArrowUp } from 'lucide-react'
import { Card } from './library'
import type { Entry, Section } from './shared'

// A pixel offset alone drifts as estimated rows are replaced by measured ones.
export function rememberPosition() {
  const top = document.querySelector('header')!.getBoundingClientRect().bottom
  const visible = Array.from(document.querySelectorAll<HTMLElement>('.virtual-results .card')).find(
    (card) => card.getBoundingClientRect().bottom > top
  )
  const index = Number(visible?.getAttribute('aria-posinset')) - 1
  const archivePosition =
    visible && scrollY > 0 ? { index, top: visible.getBoundingClientRect().top } : null
  history.replaceState({ ...history.state, archivePosition }, '')
}

type Props = {
  ref: Ref<() => void>
  rows: Entry[]
  offset: number
  sections: Section[]
  view: 'grid' | 'list'
}

export function VirtualResults({ ref, rows, offset, sections, view }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ columns: 1, width: 0, margin: 0, gap: 0 })
  const { columns, width, margin, gap } = layout
  const [focusFirst, setFocusFirst] = useState(false)
  const [focused, setFocused] = useState<number>()
  const anchor = useRef<{ index: number; top: number } | null>(null)
  const virtual = useWindowVirtualizer<HTMLUListElement>({
    count: Math.ceil((rows.length - offset) / columns),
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
      if (!width || event.key !== 'End' || event.defaultPrevented) return
      const target = event.target
      const fromList = target instanceof Node && element.contains(target)
      if (!fromList && target !== document.body) return
      event.preventDefault()
      // Measure the final rows before scrolling to the document's actual end.
      virtual.scrollToIndex(virtual.options.count - 1, {
        align: 'end',
        onSettled(reached) {
          if (reached) window.scrollTo(0, document.documentElement.scrollHeight)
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
    if (saved && saved.index >= offset && saved.index < rows.length) {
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
  }, [width, columns, virtual, offset, rows.length])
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
              {rows.slice(start, start + columns).map((row, i) => (
                <Card
                  key={row.url}
                  row={row}
                  section={sections.find((s) => s.id === row.category)!}
                  position={start + i + 1}
                  size={rows.length}
                />
              ))}
            </ul>
          )
        })}
      </div>
      <div className="results-end">End of results · {rows.length} resources</div>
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
