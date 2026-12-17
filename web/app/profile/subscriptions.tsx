'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { change, useProfile } from './state'
import { notify } from '../notice'
import type { Story, Writer } from './model'

type Window = { version: string; updated: string; next: number | null; rows: Story[] }

export function useNews(enabled: boolean) {
  const [data, setData] = useState<Window & { windows: number }>()
  const { follows, bylines } = useProfile((s) => s.prefs)
  const [failed, fail] = useState(false)
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  const load = useCallback(async (previous?: Window & { windows: number }) => {
    if (active.current) return
    const c = new AbortController()
    active.current = c
    setBusy(true)
    fail(false)
    try {
      const params = previous
        ? '?' + new URLSearchParams({ version: previous.version, after: String(previous.next) })
        : ''
      let response = await fetch('/profile/posts.json' + params, { signal: c.signal })
      if (previous && response.status === 409) {
        // Never append rows from a new publication to a stale cursor.
        previous = undefined
        response = await fetch('/profile/posts.json', { signal: c.signal })
      }
      if (!response.ok) throw Error('Could not load posts')
      const batch: Window = await response.json()
      if (c.signal.aborted) return
      if (
        previous &&
        (batch.version !== previous.version ||
          (batch.next !== null && batch.next <= (previous.next ?? 0)))
      )
        throw Error('Invalid publication cursor')
      setData(
        previous
          ? { ...batch, rows: [...previous.rows, ...batch.rows], windows: previous.windows + 1 }
          : { ...batch, windows: 1 }
      )
    } catch {
      if (!c.signal.aborted) fail(true)
    } finally {
      if (active.current === c) {
        active.current = null
        setBusy(false)
      }
    }
  }, [])
  useEffect(() => {
    // Reopening the tab starts a new window. Don't briefly show the last
    // publisher list's results before replacing them with the first batch.
    if (!enabled) {
      setData(undefined)
      setBusy(false)
      fail(false)
      return
    }
    void load()
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [enabled, load])
  // A quiet publisher may not occur in the first slice. Look ahead at most two
  // more public slices without sending profile identifiers or pulling the archive.
  useEffect(() => {
    if (
      !enabled ||
      !data ||
      busy ||
      failed ||
      data.windows >= 3 ||
      data.next === null ||
      (!follows.length && !bylines.length)
    )
      return
    if (
      !data.rows.some(
        (r) =>
          follows.includes(r.source.url) ||
          (!!r.author && bylines.includes(r.author + ' · ' + r.source.url))
      )
    )
      void load(data)
  }, [data, busy, failed, enabled, load, follows, bylines])
  return {
    rows: data?.rows,
    updated: data?.updated,
    more: data?.next != null,
    load: () => load(data),
    busy,
    failed
  }
}
const date = (s: string | number) =>
  new Date(s).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
export function feedNote(w?: Writer) {
  if (!w) return 'Feed status unavailable'
  const status = w.failures
    ? 'Refresh failed · Retry pending'
    : w.latest
      ? 'Last post ' + date(w.latest)
      : w.success
        ? 'No recent posts'
        : 'Awaiting feed data'
  return (
    status +
    (w.success
      ? ' · Last successful refresh ' + date(w.success)
      : w.checked
        ? ' · Checked ' + date(w.checked)
        : '')
  )
}

export function Snooze({ url, name }: { url: string; name: string }) {
  const p = useProfile((s) => s.prefs)
  const until = p.snoozed[url]
  const active = until > Date.now()
  const Icon = active ? Bell : BellOff
  const label = active ? 'Resume ' + name : 'Snooze ' + name + ' for 7 days'
  return (
    <button
      type="button"
      className="relative z-1 inline-flex items-center justify-center size-9 rounded-lg text-(--soft) aria-pressed:text-(--accent) hover:bg-(--slate-4)"
      aria-pressed={active}
      aria-label={label}
      title={active ? 'Resume now · Snoozed until ' + date(until) : label}
      onClick={() => {
        const snoozed = { ...p.snoozed }
        if (active) delete snoozed[url]
        else snoozed[url] = Date.now() + 7 * 86400000
        if (change({ ...p, snoozed }))
          notify(active ? 'Publisher resumed' : 'Snoozed in Following for 7 days', 'success')
      }}
    >
      <Icon size={16} />
    </button>
  )
}

export function SourceStatus({ url }: { url: string }) {
  const [status, setStatus] = useState<{ url: string; text: string }>()
  useEffect(() => {
    const c = new AbortController()
    fetch('/profile/index.json', { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((writers: Writer[]) => {
        if (!c.signal.aborted)
          setStatus({ url, text: feedNote(writers.find((w) => w.url === url)) })
      })
      .catch(() => {
        if (!c.signal.aborted) setStatus({ url, text: 'Feed status unavailable' })
      })
    return () => c.abort()
  }, [url])
  return (
    <p className="text-[13px] text-(--soft) my-2" role="status">
      {status?.url === url ? status.text : 'Checking publisher status…'}
    </p>
  )
}
