import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus, TrendingUp } from 'lucide-react'
import type { Report, TrendWindow } from '../../discovery/trend-data'
import { Mark } from '../../mark'
import { countAction } from '../../discovery/device'
import { visibility } from '../../discovery/library'
import { ReadingLink, QueueButton } from '../../profile/queue'
import type { Board } from '../use-dashboard'
import { chip, heading, items, label, line, muted, small, title, dt } from '../ui'

type Request = { window: TrendWindow; topic?: string; cursor?: number; version?: string }
export default function Trends({ board }: { board: Board }) {
  const [request, load] = useState<Request>({ window: '24h' })
  const [data, show] = useState<Report>()
  const [busy, setBusy] = useState(true)
  const [message, say] = useState('')
  const [failed, fail] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function refresh() {
      setBusy(true)
      fail(false)
      say('')
      try {
        const params = new URLSearchParams({ window: request.window })
        if (request.topic && request.version) {
          params.set('topic', request.topic)
          params.set('version', request.version)
          if (request.cursor) params.set('cursor', String(request.cursor))
        }
        const get = (query: URLSearchParams) =>
          fetch('/discovery/trends.json?' + query, { signal, credentials: 'omit' })
        let response = await get(params)
        let stale = false
        if (response.status === 409 && request.topic) {
          stale = true
          if (signal.aborted) return
          show(undefined)
          response = await get(new URLSearchParams({ window: request.window }))
        }
        if (!response.ok) throw Error()
        const next: Report = await response.json()
        if (signal.aborted) return
        show((old) =>
          request.cursor && old?.version === next.version && next.selected === old.selected
            ? { ...next, rows: old.rows.concat(next.rows) }
            : next
        )
        if (stale) say('Coverage changed. Select a topic to see the latest articles.')
        if (next.selected && !request.cursor) countAction('start_trending_opened')
      } catch {
        if (!signal.aborted) {
          fail(true)
          show(undefined)
        }
      } finally {
        if (!signal.aborted) setBusy(false)
      }
    }
    void refresh()
    return () => controller.abort()
  }, [request])
  useEffect(() => {
    if (!data) return
    function check() {
      if (data && Date.now() >= data.validUntil && document.visibilityState === 'visible') {
        show(undefined)
        load({ window: data.window })
      }
    }
    const timer = window.setTimeout(check, Math.max(1000, data.validUntil - Date.now() + 50))
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [data])
  const personal = visibility(board.prefs, board.now)
  const rows =
    data?.rows.filter((r) => personal.visible(r) && (!r.expiresAt || r.expiresAt > Date.now())) ??
    []
  return (
    <>
      <h2 className={heading}>
        <TrendingUp className="text-(--mint-11)" />
        Trending in tech
      </h2>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <span className={muted + ' mr-auto'}>Across CSBuddy feeds</span>
        {(['24h', '7d'] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={value === request.window}
            className={chip}
            onClick={() => {
              if (value === request.window && data && !failed) return
              show(undefined)
              load({ window: value })
            }}
          >
            {value}
          </button>
        ))}
      </div>
      <div role="status" className={muted}>
        {busy ? 'Checking coverage…' : message}
      </div>
      {failed && (
        <p className={muted}>
          Trends are unavailable.{' '}
          <button type="button" className={small} onClick={() => load({ window: request.window })}>
            Retry trends
          </button>
        </p>
      )}
      {data && (
        <>
          <ol className={items}>
            {data.topics.map((t, i) => {
              const opened = t.name === data.selected
              const Icon =
                t.change === null || t.change === 0
                  ? Minus
                  : t.change > 0
                    ? ArrowUpRight
                    : ArrowDownRight
              return (
                <li key={t.name}>
                  <button
                    type="button"
                    aria-expanded={opened}
                    className="w-full py-3 text-left gap-2 text-sm hover:text-(--mint-11) aria-expanded:text-(--mint-11)"
                    onClick={() => {
                      if (opened) {
                        show({ ...data, selected: undefined, rows: [], next: null })
                        load({ window: data.window })
                      } else load({ window: data.window, topic: t.name, version: data.version })
                    }}
                  >
                    <span className="text-xs text-(--soft) font-mono">0{i + 1}</span>
                    <strong className="font-medium">{t.name}</strong>
                    <span className="text-xs ml-auto text-(--soft) tabular-nums">
                      {t.count} sites
                    </span>
                    {t.change !== null && (
                      <span
                        className="inline-flex items-center text-xs"
                        role="img"
                        aria-label={'Change in sites ' + t.change}
                      >
                        <Icon className="size-4!" />
                        {Math.abs(t.change)}
                      </span>
                    )}
                  </button>
                  {opened && (
                    <div className="p-2 mb-3 rounded-xl bg-(--slate-3)">
                      {rows.map((row) => (
                        <div
                          key={row.url}
                          className="flex gap-1 items-center text-sm"
                          data-command-target=""
                        >
                          <ReadingLink item={row} className={line}>
                            <Mark row={row.source} />
                            <span className="min-w-0">
                              <span className={title}>{row.title}</span>
                              <span className={label}>{row.source.name}</span>
                            </span>
                          </ReadingLink>
                          {board.privateView && <QueueButton post={row} />}
                        </div>
                      ))}
                      {rows.length < data.rows.length && (
                        <p className={muted}>
                          {data.rows.length - rows.length} hidden by filters or expiry.
                        </p>
                      )}
                      {data.next != null && (
                        <button
                          type="button"
                          disabled={busy}
                          className={chip}
                          onClick={() =>
                            load({
                              window: data.window,
                              topic: t.name,
                              version: data.version,
                              cursor: data.next ?? 0
                            })
                          }
                        >
                          More sources
                        </button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          {!data.topics.length && (
            <p className={muted + ' my-5'}>
              No topic has coverage from three different sites in this window.{' '}
              <a href="/rss" className="text-(--mint-11)">
                Browse RSS →
              </a>
            </p>
          )}
          <details className={muted + ' mt-3'}>
            <summary className="cursor-pointer">How coverage is counted</summary>
            <p>
              One matching headline per publisher domain, before personal filters. We remove known
              copies. Arrows compare site counts with the previous period when both have enough
              evidence. Feed limits and missing posts affect results.
            </p>
            <p>
              Calculated {dt(data.asOf)}. {data.updated && 'Feed updated ' + dt(data.updated) + '.'}
            </p>
          </details>
        </>
      )}
    </>
  )
}
