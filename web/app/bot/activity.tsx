'use client'
import { useEffect, useRef, useState } from 'react'
import type { botStats, metrics, sourceAccess } from './status'

type Totals = ReturnType<typeof botStats>
const number = new Intl.NumberFormat('en-US')
function Counter({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null)
  const current = useRef(0)
  const [display, setDisplay] = useState(value)
  useEffect(() => {
    const node = element.current
    if (!node) return
    let frame = 0
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const finish = () => {
      cancelAnimationFrame(frame)
      current.current = value
      setDisplay(value)
    }
    if (reduce.matches || !('IntersectionObserver' in window)) {
      finish()
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      observer.disconnect()
      const from = current.current
      if (from === value || reduce.matches) {
        finish()
        return
      }
      const start = performance.now()
      function step(now: number) {
        const t = Math.min(1, Math.max(0, (now - start) / 850))
        current.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3))
        setDisplay(current.current)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    })
    observer.observe(node)
    reduce.addEventListener('change', finish)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      reduce.removeEventListener('change', finish)
    }
  }, [value])
  return (
    <>
      <span ref={element} aria-hidden="true">
        {number.format(display)}
      </span>
      <span className="sr-only">{number.format(value)}</span>
    </>
  )
}

export function Activity({
  initial,
  labels,
  coverage
}: {
  initial: Totals
  labels: typeof metrics
  coverage: ReturnType<typeof sourceAccess>
}) {
  const [sources, setSources] = useState(coverage)
  const [totals, setTotals] = useState(initial)
  const [updated, setUpdated] = useState('')
  const [failed, setFailed] = useState(false)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    let request: AbortController | undefined
    let timer: number | undefined
    async function refresh() {
      window.clearTimeout(timer)
      request?.abort()
      if (document.hidden) return
      const controller = new AbortController()
      request = controller
      try {
        const response = await fetch('/bot/status.json', {
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])
        })
        if (!response.ok) throw Error()
        const data = await response.json()
        if (controller.signal.aborted) return
        if (
          data.totals !== null &&
          !Object.keys(labels).every(
            (key) => Number.isSafeInteger(data.totals?.[key]) && data.totals[key] >= 0
          )
        )
          throw Error()
        const info = data.sourceAccess
        if (
          info !== null &&
          (![info.blocked, info.evaluated, info.total].every(Number.isSafeInteger) ||
            info.blocked < 0 ||
            info.blocked > info.evaluated ||
            info.evaluated > info.total)
        )
          throw Error()
        setSources(info)
        setTotals(data.totals)
        setUpdated(new Date().toLocaleTimeString())
        setFailed(false)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 15000)
      }
    }
    void refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      request?.abort()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [paused, labels])
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <span
            aria-hidden="true"
            className={
              'size-2 rounded-full ' + (paused || failed ? 'bg-(--soft)' : 'bg-(--mint-9)')
            }
          />
          {paused ? 'Paused' : failed ? 'Update failed · retrying' : 'Live · every 15 s'}
        </span>
        {updated && <span>Updated {updated}</span>}
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          className="ml-auto cursor-pointer rounded-lg border border-(--line) px-3 py-1 hover:bg-(--slate-3)"
        >
          {paused ? 'Resume updates' : 'Pause updates'}
        </button>
      </div>
      <div className="mt-4 rounded-xl border border-(--line) bg-(--slate-2) p-4">
        <h3 className="font-semibold">Unique sources blocked by robots.txt</h3>
        {sources?.evaluated ? (
          <>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums text-(--mint-11)">
                <Counter value={sources.blocked} />
              </span>
              <span className="text-sm">
                of {number.format(sources.evaluated)} sources with current rules
              </span>
            </div>
            <p className="mt-2 text-sm">
              Each source counts once, using its feed or, if unconnected, its discovery page.{' '}
              {number.format(sources.total - sources.evaluated)} of {number.format(sources.total)}{' '}
              sources have no current rules and are excluded.
            </p>
          </>
        ) : (
          <p className="text-sm">Waiting for current robots.txt rules.</p>
        )}
      </div>
      <h3 className="mt-5 font-semibold">Requests · last 7 UTC days</h3>
      {totals ? (
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Object.entries(labels).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-(--line) p-4">
              <dt className="text-sm">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums text-(--mint-11)">
                <Counter value={totals[key as keyof typeof labels]} />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>No activity has been recorded for this window.</p>
      )}
    </>
  )
}
