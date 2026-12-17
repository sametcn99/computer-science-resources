'use client'

import { useEffect, useRef, useState } from 'react'
import { CircleCheck, CircleAlert, Info, TriangleAlert, Undo2, X } from 'lucide-react'
import { createStore, useStore } from 'zustand'

const styles = {
  success: { icon: CircleCheck, color: 'text-(--mint-9)', duration: 3600 },
  info: { icon: Info, color: 'text-[#9ac7ff]', duration: 5500 },
  warning: { icon: TriangleAlert, color: 'text-(--amber-11)', duration: 7500 },
  error: { icon: CircleAlert, color: 'text-[#ff989e]', duration: 9000 },
  undo: { icon: Undo2, color: 'text-(--mint-9)', duration: 0 }
}
type Kind = keyof typeof styles
type Notice = { id: number; text: string; kind: Kind; key?: string; undo?: () => void }
type Option = Exclude<Kind, 'undo'> | (() => void)

// Modal dialogs need their own live region inside the focus boundary.
export function createNotifications() {
  let sequence = 0
  const store = createStore<{ items: Notice[] }>(() => ({ items: [] }))
  function dismiss(id: number) {
    store.setState(({ items }) => ({ items: items.filter((item) => item.id !== id) }))
  }
  function notify(text: string, option: Option = 'info', key?: string) {
    const notice: Notice =
      typeof option === 'function'
        ? { id: ++sequence, key, text, kind: 'undo', undo: option }
        : { id: ++sequence, key, text, kind: option }
    store.setState(({ items }) => {
      if (key) items = items.filter((item) => item.key !== key)
      const undo = notice.undo ? notice : items.find((item) => item.undo)
      const transient = items.filter(
        (item) => !item.undo && (item.text !== text || item.kind !== notice.kind)
      )
      if (!notice.undo) transient.push(notice)
      return { items: [...transient.slice(-2), ...(undo ? [undo] : [])] }
    })
  }
  async function copyText(value: string, success = 'Copied to clipboard', manual?: () => void) {
    try {
      await navigator.clipboard.writeText(value)
      notify(success, 'success')
      return true
    } catch {
      manual?.()
      notify(
        manual ? 'Select and copy the text manually.' : 'Could not copy to clipboard.',
        'error'
      )
      return false
    }
  }
  return { notify, copyText, dismiss, store, clear: () => store.setState({ items: [] }) }
}
const globalNotices = createNotifications()
export const { notify, copyText, clear: clearNotices } = globalNotices

export function Notifications({
  channel = globalNotices
}: {
  channel?: ReturnType<typeof createNotifications>
}) {
  const { store, dismiss } = channel
  const items = useStore(store, (state) => state.items)
  const inline = channel !== globalNotices
  return (
    <section
      aria-label="Notifications"
      className={
        inline
          ? 'sticky bottom-0 z-1 px-2'
          : 'pointer-events-none fixed z-10 inset-x-0 mx-auto w-[min(410px,calc(100%_-_28px))] bottom-[max(20px,env(safe-area-inset-bottom))] max-620:bottom-[max(14px,env(safe-area-inset-bottom))]'
      }
    >
      <div role="status" aria-live="polite" aria-relevant="additions" className="grid gap-2">
        {items.map((item) => (
          <Notification key={item.id} item={item} dismiss={dismiss} />
        ))}
      </div>
    </section>
  )
}
function Notification({ item, dismiss }: { item: Notice; dismiss: (id: number) => void }) {
  const { icon: Icon, color, duration } = styles[item.kind]
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [hidden, setHidden] = useState(false)
  const paused = hover || focus || hidden
  const remaining = useRef(duration)
  useEffect(() => {
    if (!duration) return
    const update = () => setHidden(document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [duration])
  useEffect(() => {
    if (!duration || paused) return
    const start = performance.now()
    const timer = window.setTimeout(() => dismiss(item.id), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (performance.now() - start))
    }
  }, [paused, duration, dismiss, item.id])
  const controls = {
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
    onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        dismiss(item.id)
      }
    }
  }
  return (
    <div
      data-notice={item.kind}
      className={`${item.undo ? 'undo-notice ' : ''}pointer-events-auto min-w-0 m-0 relative flex items-center gap-3 rounded-[15px] [border:1px_solid_var(--slate-7)] bg-(--slate-3) text-(--slate-12) p-[11px_9px_11px_14px] shadow-[0_12px_36px_#0005,0_2px_5px_#0003] motion-safe:animate-notice-in`}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHover(true)
      }}
      onPointerLeave={() => setHover(false)}
    >
      <span
        aria-hidden="true"
        className={`grid shrink-0 size-8 place-items-center rounded-full [background:color-mix(in_srgb,currentColor_11%,transparent)] ${color}`}
      >
        <Icon size={18} />
      </span>
      <span className="flex-1 min-w-0 text-[13px] leading-[1.5] font-medium wrap-anywhere">
        <span className="sr-only">{item.kind === 'undo' ? '' : item.kind + ' '}</span>
        {item.text}
      </span>
      {item.undo && (
        <button
          type="button"
          {...controls}
          className="shrink-0 min-h-9 rounded-lg px-2.5 font-semibold text-[13px] text-(--mint-11) bg-(--mint-3) hover:bg-(--mint-5)"
          onClick={() => {
            dismiss(item.id)
            item.undo?.()
          }}
        >
          Undo
        </button>
      )}
      <button
        type="button"
        {...controls}
        aria-label="Dismiss notification"
        className="size-9 shrink-0 rounded-lg text-(--slate-11) hover:bg-(--slate-5) hover:text-(--slate-12) p-0! [border:0]!"
        onClick={() => dismiss(item.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
      {!!duration && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-4 bottom-0 h-[2px] origin-left rounded-full bg-current opacity-60 motion-reduce:hidden animate-notice-time ${color}`}
          style={{
            animationDuration: duration + 'ms',
            animationPlayState: paused ? 'paused' : 'running'
          }}
        />
      )}
    </div>
  )
}
