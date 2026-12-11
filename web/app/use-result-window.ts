import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref
} from 'react'
import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/react-virtual'
import { rememberPosition } from './archive-position'

export function useResultWindow({
  slots,
  view,
  ready,
  offset = 0,
  archive = false,
  ref
}: {
  slots: { start: number }[]
  view: 'grid' | 'list' | 'compact'
  ready: boolean
  offset?: number
  archive?: boolean
  ref?: Ref<() => void>
}) {
  const container = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ columns: 1, width: 0, margin: 0, gap: 0 })
  const { columns, width, margin, gap } = layout
  // When a short RSS list begins windowing, seed estimates from its actual rows.
  const shortRowSizes = useRef(new Map<number, number>())
  useLayoutEffect(() => {
    if (archive || ready || !width) return
    const cells = container.current?.querySelectorAll<HTMLElement>(':scope > ul > li')
    if (!cells) return
    const sizes = new Map<number, number>()
    let index = 0
    for (const cell of cells) {
      // A full-width insert adds height to the preceding virtual row, not another slot.
      const extra = cell.hasAttribute('data-row-extra')
      const position = extra ? index - 1 : index++
      const start = slots[Math.floor(position / columns) * columns]?.start
      if (start === undefined) continue
      const height = sizes.get(start) ?? 0
      sizes.set(
        start,
        extra ? height + gap + cell.offsetHeight : Math.max(height, cell.offsetHeight)
      )
    }
    shortRowSizes.current = sizes
  }, [slots, ready, width, columns, archive, gap])
  const slotMap = useRef(slots)
  useLayoutEffect(() => {
    slotMap.current = slots
  }, [slots])
  const [focusFirst, setFocusFirst] = useState(false)
  const [focused, setFocused] = useState<number>()
  const anchor = useRef<{ index: number; top: number } | null>(null)
  const lastVisible = useRef<{ index: number; top: number } | null>(null)
  const rowKey = useCallback(
    (index: number) => slots[index * columns]?.start ?? index,
    [slots, columns]
  )
  const virtual = useWindowVirtualizer<HTMLUListElement>({
    getItemKey: rowKey,
    count: Math.ceil(slots.length / columns),
    enabled: width > 0 && ready,
    useFlushSync: false,
    estimateSize: (index) =>
      shortRowSizes.current.get(rowKey(index)) ??
      (view === 'grid' ? 220 : view === 'compact' ? 70 : 128),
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
    // An End jump may still be reconciling newly measured rows when the reader scrolls again.
    const gestures = ['keydown', 'wheel', 'pointerdown', 'touchstart']
    function interrupt() {
      lastVisible.current = null
      anchor.current = null
      virtual.cancelScroll()
    }
    for (const event of gestures)
      window.addEventListener(event, interrupt, { capture: true, passive: true })
    return () => {
      for (const event of gestures) window.removeEventListener(event, interrupt, true)
    }
  }, [virtual])
  useLayoutEffect(() => {
    const element = container.current!
    if (archive && !width) anchor.current = history.state?.archivePosition
    function trackVisible() {
      if (!width || element.clientWidth !== width) return
      const header = document.querySelector('header')!.getBoundingClientRect().bottom
      const row = Array.from(element.querySelectorAll<HTMLElement>(':scope > [data-index]')).find(
        (row) => {
          const box = row.getBoundingClientRect()
          return box.bottom > header && box.top < innerHeight
        }
      )
      const slot = row && slotMap.current[Number(row.dataset.index) * layout.columns]
      lastVisible.current =
        slot && row ? { index: slot.start, top: row.getBoundingClientRect().top } : null
    }
    function resize() {
      const style = getComputedStyle(element)
      const columns = Number(style.getPropertyValue('--columns')) || 1
      const width = element.clientWidth
      if (!width) return
      const margin = element.getBoundingClientRect().top + window.scrollY
      const gap = parseFloat(style.rowGap) || 0
      if (layout.width && (layout.width !== width || layout.columns !== columns)) {
        const visible = lastVisible.current
        if (visible && scrollY > layout.margin - visible.top && scrollY > 0)
          anchor.current = {
            index: visible.index,
            top: Math.max(
              visible.top,
              document.querySelector('header')!.getBoundingClientRect().bottom
            )
          }
      } else trackVisible()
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
      if (!virtual.options.enabled || !virtual.options.count) return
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
    window.addEventListener('scroll', trackVisible, { passive: true })
    window.addEventListener('resize', resize)
    if (archive) window.addEventListener('pagehide', rememberPosition)
    window.addEventListener('keydown', reachFooter)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', trackVisible)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pagehide', rememberPosition)
      window.removeEventListener('keydown', reachFooter)
    }
  }, [layout, virtual, width, archive])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Display modes have different row heights.
  useLayoutEffect(() => {
    if (!width || !ready) return
    virtual.measure()
    container.current!.querySelectorAll<HTMLUListElement>(':scope > ul').forEach((row) => {
      virtual.resizeItem(Number(row.dataset.index), row.offsetHeight)
    })
    const saved = anchor.current
    if (!saved || saved.index < offset) return
    const index = Math.floor(
      slotMap.current.findLastIndex((slot) => slot.start <= saved.index) / columns
    )
    if (index < 0) return
    // History restoration, browser scroll clamping and row measurements can land on
    // separate frames. Keep the content anchor until the real row is in place.
    let frame = 0
    let stable = 0
    const deadline = performance.now() + 3000
    const gestures = ['wheel', 'pointerdown', 'keydown', 'touchstart']
    function cleanup() {
      cancelAnimationFrame(frame)
      for (const event of gestures) window.removeEventListener(event, finish, true)
    }
    function finish() {
      cleanup()
      if (anchor.current === saved) anchor.current = null
      if (archive && history.state?.archivePosition)
        history.replaceState({ ...history.state, archivePosition: null }, '')
    }
    const top = saved.top
    function restore() {
      const row = container.current?.querySelector('[data-index="' + index + '"]')
      const target = row
        ? scrollY + row.getBoundingClientRect().top
        : virtual.getOffsetForIndex(index, 'start')?.[0]
      if (target !== undefined) {
        const y = Math.max(
          0,
          Math.min(document.documentElement.scrollHeight - innerHeight, target - top)
        )
        if (Math.abs(scrollY - y) > 1) {
          stable = 0
          window.scrollTo({ top: y, behavior: 'instant' })
        } else if (row && !row.querySelector('.skeleton')) stable++
      }
      if (stable >= 4 || performance.now() >= deadline) finish()
      else frame = requestAnimationFrame(restore)
    }
    for (const event of gestures)
      window.addEventListener(event, finish, { capture: true, passive: true })
    frame = requestAnimationFrame(restore)
    return cleanup
  }, [width, columns, virtual, offset, ready, archive, view])
  useImperativeHandle(ref, () => () => setFocusFirst(true), [])
  useLayoutEffect(() => {
    if (!focusFirst || !width) return
    const link = container.current!.querySelector<HTMLAnchorElement>(
      '[data-index="0"] summary, [data-index="0"] .resource a'
    )
    window.scrollTo(0, 0)
    link?.focus({ preventScroll: true })
    link?.scrollIntoView({ block: 'nearest' })
    setFocusFirst(false)
  }, [focusFirst, width])
  return { container, columns, margin, virtual, setFocused }
}
