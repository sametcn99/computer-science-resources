'use client'

import { Maximize, Minimize, Minus, Plus, Scan, Workflow } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Point = { x: number; y: number }
type Zoom = (factor: number, point?: Point, previous?: Point) => void

function pinch(touches: TouchList) {
  const [a, b] = [touches[0], touches[1]]
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
  }
}

export function Diagram({ src, source, label }: { src: string; source: string; label: string }) {
  const panel = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const zoom = useRef<Zoom>(() => {})
  const [percent, setPercent] = useState(100)
  const [ready, setReady] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [canExpand, setCanExpand] = useState(false)
  useEffect(() => {
    const area = viewport.current!
    const img = image.current!
    const container = panel.current!
    let scale = 1
    let drag: Point | undefined
    let gesture: ReturnType<typeof pinch> | undefined
    function fit() {
      if (!img.naturalWidth || !area.clientWidth) return
      const ratio = Math.min(
        area.clientWidth / img.naturalWidth,
        area.clientHeight / img.naturalHeight
      )
      img.style.width = img.naturalWidth * ratio + 'px'
      scale = 1
      setPercent(100)
      setReady(true)
    }
    zoom.current = (factor, point, previous) => {
      if (!factor) return fit()
      const next = Math.min(12, Math.max(1, scale * factor))
      const bounds = area.getBoundingClientRect()
      const focus = point ?? {
        x: bounds.left + area.clientWidth / 2,
        y: bounds.top + area.clientHeight / 2
      }
      const from = previous ?? focus
      const before = img.getBoundingClientRect()
      const x = (from.x - before.left) / before.width
      const y = (from.y - before.top) / before.height
      img.style.width = (before.width * next) / scale + 'px'
      const after = img.getBoundingClientRect()
      area.scrollBy(after.left + x * after.width - focus.x, after.top + y * after.height - focus.y)
      scale = next
      setPercent(Math.round(next * 100))
    }
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey && document.fullscreenElement !== container) return
      e.preventDefault()
      zoom.current(Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.002 : 0.05)), {
        x: e.clientX,
        y: e.clientY
      })
    }
    function down(e: PointerEvent) {
      if (e.pointerType === 'touch' || e.button !== 0 || scale <= 1) return
      area.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY }
    }
    function move(e: PointerEvent) {
      if (!drag || !area.hasPointerCapture(e.pointerId)) return
      area.scrollBy(drag.x - e.clientX, drag.y - e.clientY)
      drag = { x: e.clientX, y: e.clientY }
    }
    function stop() {
      drag = undefined
    }
    function touch(e: TouchEvent) {
      if (e.touches.length !== 2) {
        gesture = undefined
        return
      }
      if (e.cancelable) e.preventDefault()
      const current = pinch(e.touches)
      if (gesture) zoom.current(current.distance / gesture.distance, current, gesture)
      gesture = current
    }
    function fullscreenChange() {
      setFullscreen(document.fullscreenElement === container)
    }
    setCanExpand(!!document.fullscreenEnabled)
    // Scrollbars can change the content box during zoom. Only refit on a layout resize.
    const observer = new ResizeObserver(fit)
    observer.observe(area, { box: 'border-box' })
    img.addEventListener('load', fit)
    area.addEventListener('wheel', wheel, { passive: false })
    area.addEventListener('pointerdown', down)
    area.addEventListener('pointermove', move)
    area.addEventListener('lostpointercapture', stop)
    const events = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const
    for (const name of events) area.addEventListener(name, touch, { passive: false })
    document.addEventListener('fullscreenchange', fullscreenChange)
    fit()
    return () => {
      observer.disconnect()
      img.removeEventListener('load', fit)
      area.removeEventListener('wheel', wheel)
      area.removeEventListener('pointerdown', down)
      area.removeEventListener('pointermove', move)
      area.removeEventListener('lostpointercapture', stop)
      for (const name of events) area.removeEventListener(name, touch)
      document.removeEventListener('fullscreenchange', fullscreenChange)
    }
  }, [])
  const expandLabel = fullscreen ? 'Exit fullscreen' : 'View fullscreen'
  return (
    <figure className="mx-0 my-6 min-w-0">
      <div
        ref={panel}
        className="flex flex-col rounded-xl overflow-hidden bg-[#142420] border border-solid border-(--slate-6) fullscreen:rounded-none"
      >
        {ready && (
          <div className="flex items-center gap-1 p-2 bg-(--slate-3) [&_button]:size-10 [&_button]:rounded-lg [&_button:enabled:hover]:bg-(--slate-5) [&_button:disabled]:opacity-35 [&_button:disabled]:cursor-default [&_button:focus-visible]:outline-offset-[-2px]">
            <Workflow className="ml-2 text-(--mint-11) max-359:hidden" />
            <span className="max-480:hidden text-[13px] ml-1">Diagram</span>
            <button
              type="button"
              className="ml-auto"
              title="Zoom out"
              aria-label="Zoom out"
              disabled={percent <= 100}
              onClick={() => zoom.current(1 / 1.4)}
            >
              <Minus />
            </button>
            <output className="w-14 text-center text-xs tabular-nums">{percent}%</output>
            <button
              type="button"
              title="Zoom in"
              aria-label="Zoom in"
              disabled={percent >= 1200}
              onClick={() => zoom.current(1.4)}
            >
              <Plus />
            </button>
            <button
              type="button"
              title="Fit diagram"
              aria-label="Fit diagram"
              onClick={() => zoom.current(0)}
            >
              <Scan />
            </button>
            {canExpand && (
              <button
                type="button"
                aria-label={expandLabel}
                title={expandLabel}
                onClick={() =>
                  void (
                    fullscreen ? document.exitFullscreen() : panel.current!.requestFullscreen()
                  ).catch(() => setCanExpand(false))
                }
              >
                {fullscreen ? <Minimize /> : <Maximize />}
              </button>
            )}
          </div>
        )}
        <section
          ref={viewport}
          aria-label={label + ' diagram'}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard zoom and native scrolling require focus.
          tabIndex={0}
          className={
            'flex min-h-0 overflow-auto overscroll-x-contain select-none focus-visible:outline-offset-[-3px]! ' +
            (fullscreen ? 'flex-1 ' : 'max-h-[65svh] h-[clamp(240px,40vw,410px)] ') +
            (percent > 100 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')
          }
          onDoubleClick={(e) => zoom.current(percent > 100 ? 0 : 2, { x: e.clientX, y: e.clientY })}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (e.key === '+' || e.key === '=') zoom.current(1.4)
            else if (e.key === '-') zoom.current(1 / 1.4)
            else if (e.key === '0') zoom.current(0)
            else return
            e.preventDefault()
          }}
        >
          {/* biome-ignore lint/performance/noImgElement: Pre-rendered inline SVG with intrinsic dimensions for zoom. */}
          <img
            ref={image}
            className="block m-auto shrink-0 max-w-none h-auto pointer-events-none"
            draggable={false}
            src={src}
            alt={label + '. Diagram source follows.'}
          />
        </section>
        {ready && (
          <div className="text-center text-xs text-[#aec9c1] py-2 px-3">
            <span className="max-700:hidden">
              Ctrl / ⌘ + scroll to zoom · Drag to pan · 0 to fit
            </span>
            <span className="hidden max-700:inline">Pinch to zoom · Drag to pan</span>
          </div>
        )}
      </div>
      <details className="mt-2">
        <summary className="text-sm cursor-pointer">Diagram source</summary>
        <pre>
          <code>{source}</code>
        </pre>
      </details>
    </figure>
  )
}
