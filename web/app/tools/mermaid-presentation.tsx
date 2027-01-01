'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ArrowLeft, Maximize, Minimize, Minus, Plus, Scan } from 'lucide-react'

type Point = { x: number; y: number }
const fit = { x: 0, y: 0, scale: 1 }
const button = 'size-11 rounded-full text-white hover:bg-white/15 focus-visible:bg-white/15'
const bar =
  'absolute z-10 flex items-center rounded-full bg-[#101418ed] shadow-xl text-white transition-opacity motion-reduce:transition-none focus-within:opacity-100 focus-within:pointer-events-auto'

export default function Presentation({
  image,
  background,
  title,
  exit
}: {
  image: string
  background: string
  title: string
  exit: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const contacts = useRef(new Map<number, Point>())
  const [view, move] = useState(fit)
  const [full, setFull] = useState(false)
  const [available, setAvailable] = useState(false)
  const [controls, reveal] = useState(true)
  const timer = useRef<number | undefined>(undefined)
  function wake() {
    reveal(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => reveal(false), 2700)
  }
  function zoom(factor: number, at: Point = { x: 0, y: 0 }, from = at) {
    move((old) => {
      const scale = Math.min(32, Math.max(0.1, old.scale * factor))
      return {
        scale,
        x: at.x + ((old.x - from.x) * scale) / old.scale,
        y: at.y + ((old.y - from.y) * scale) / old.scale
      }
    })
  }
  function local(node: HTMLElement, x: number, y: number) {
    const rect = node.getBoundingClientRect()
    return { x: x - rect.x - rect.width / 2, y: y - rect.y - rect.height / 2 }
  }
  const interact = useEffectEvent((e?: WheelEvent) => {
    wake()
    if (!e) return
    e.preventDefault()
    zoom(
      Math.exp(-Math.min(180, Math.max(-180, e.deltaY * (e.deltaMode ? 16 : 1))) * 0.002),
      local(stage.current!, e.clientX, e.clientY)
    )
  })
  useEffect(() => {
    const modal = dialog.current!,
      surface = stage.current!
    const scroll = document.documentElement.style.overflow
    modal.showModal()
    surface.querySelector<HTMLElement>('[data-presentation-canvas]')?.focus({ preventScroll: true })
    document.documentElement.style.overflow = 'hidden'
    setAvailable(document.fullscreenEnabled && !!surface.requestFullscreen)
    function resize() {
      setFull(document.fullscreenElement === surface)
      move(fit)
    }
    const wheel = (e: WheelEvent) => interact(e)
    interact()
    surface.addEventListener('wheel', wheel, { passive: false })
    document.addEventListener('fullscreenchange', resize)
    window.addEventListener('resize', resize)
    return () => {
      clearTimeout(timer.current)
      surface.removeEventListener('wheel', wheel)
      document.removeEventListener('fullscreenchange', resize)
      window.removeEventListener('resize', resize)
      document.documentElement.style.overflow = scroll
      modal.close()
    }
  }, [])
  function toggleFull() {
    wake()
    if (document.fullscreenElement === stage.current) void document.exitFullscreen()
    else if (available) void stage.current?.requestFullscreen().catch(() => setAvailable(false))
  }
  function close() {
    if (document.fullscreenElement === stage.current) void document.exitFullscreen()
    exit()
  }
  const idle = controls ? '' : ' opacity-0 pointer-events-none'
  return (
    <dialog
      ref={dialog}
      aria-label="Mermaid presentation"
      className="fixed inset-0 m-0 p-0 w-full h-dvh max-w-none max-h-none border-0 overflow-hidden"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        wake()
        switch (e.key) {
          case '+':
          case '=':
            zoom(1.25)
            break
          case '-':
            zoom(0.8)
            break
          case '0':
            move(fit)
            break
          case 'f':
          case 'F':
            toggleFull()
            break
          case 'ArrowLeft':
            move((v) => ({ ...v, x: v.x + 60 }))
            break
          case 'ArrowRight':
            move((v) => ({ ...v, x: v.x - 60 }))
            break
          case 'ArrowUp':
            move((v) => ({ ...v, y: v.y + 60 }))
            break
          case 'ArrowDown':
            move((v) => ({ ...v, y: v.y - 60 }))
            break
          default:
            return
        }
        e.preventDefault()
      }}
    >
      <div
        ref={stage}
        className="relative w-full h-full overflow-hidden select-none"
        style={{ background }}
        onPointerMove={wake}
        onPointerDown={wake}
      >
        <div
          className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing focus-visible:outline-offset-[-4px]!"
          data-presentation-canvas=""
          role="application"
          aria-label="Diagram canvas. Use arrow keys to pan, plus or minus to zoom, zero to fit, Escape to exit."
          tabIndex={-1}
          onDoubleClick={(e) =>
            view.scale === 1 ? zoom(2, local(e.currentTarget, e.clientX, e.clientY)) : move(fit)
          }
          onPointerDown={(e) => {
            if (e.button !== 0 || contacts.current.size >= 2) return
            e.currentTarget.setPointerCapture(e.pointerId)
            contacts.current.set(e.pointerId, local(e.currentTarget, e.clientX, e.clientY))
          }}
          onLostPointerCapture={(e) => contacts.current.delete(e.pointerId)}
          onPointerMove={(e) => {
            const old = contacts.current.get(e.pointerId)
            if (!old) return
            const next = local(e.currentTarget, e.clientX, e.clientY)
            const other = [...contacts.current.values()].find((p) => p !== old)
            if (other) {
              const distance = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
              const center = (p: Point) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
              zoom(distance(next) / distance(old), center(next), center(old))
            } else zoom(1, next, old)
            contacts.current.set(e.pointerId, next)
          }}
        >
          {/* biome-ignore lint/performance/noImgElement: This is the editor's local SVG, displayed as an image. */}
          <img
            alt={title || 'Mermaid diagram'}
            src={image}
            draggable={false}
            className="block w-full h-full object-contain pointer-events-none px-[4vw] py-[9dvh]"
            style={{
              transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')'
            }}
          />
        </div>
        <div className={bar + ' top-4 left-4' + idle}>
          <button
            type="button"
            className={button}
            onClick={close}
            aria-label="Exit presentation"
            title="Exit presentation (Esc)"
          >
            <ArrowLeft />
          </button>
        </div>
        <div className={bar + ' bottom-5 left-1/2 -translate-x-1/2 p-1' + idle}>
          <button
            type="button"
            className={button}
            aria-label="Zoom out"
            title="Zoom out (−)"
            onClick={() => zoom(0.8)}
          >
            <Minus />
          </button>
          <button
            type="button"
            className="h-11 gap-2 text-sm rounded-full px-3 tabular-nums hover:bg-white/15"
            aria-label="Fit diagram"
            title="Fit diagram (0)"
            onClick={() => move(fit)}
          >
            <Scan />
            {Math.round(view.scale * 100)}%
          </button>
          <button
            type="button"
            className={button}
            aria-label="Zoom in"
            title="Zoom in (+)"
            onClick={() => zoom(1.25)}
          >
            <Plus />
          </button>
          {available && (
            <button
              type="button"
              className={button}
              aria-label={full ? 'Leave fullscreen' : 'Enter fullscreen'}
              title="Toggle fullscreen (F)"
              onClick={toggleFull}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
