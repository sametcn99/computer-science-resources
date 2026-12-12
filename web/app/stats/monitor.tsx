'use client'
import { Wordmark } from '../wordmark'
import { useEffect, useState } from 'react'
import type { WorkerStatus } from '../../../shared/runtime/worker-status'

const names: Record<string, string> = {
  feed: 'RSS feeds',
  preview: 'Page previews',
  favicon: 'Favicon hosts',
  tranco: 'Tranco list'
}
const fmt = (n: number) => n.toLocaleString('en-US')
function time(value: number | null) {
  return value ? new Date(value).toISOString().slice(11, 19) : '—'
}
export default function Monitor({ initial }: { initial?: WorkerStatus }) {
  const [data, setData] = useState(initial)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const timer = setInterval(async () => {
      try {
        const next = await (await fetch('/worker.json', { signal: controller.signal })).json()
        if (!next.asOf) throw Error()
        setData(next)
        setOffline(false)
      } catch {
        if (!controller.signal.aborted) setOffline(true)
      }
    }, 30000)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [])
  return (
    <main
      className="worker-stats [main:where(&)]:p-[34px_var(--gap)] [main:where(&)]:min-w-0 max-700:[main:where(&)]:pt-[23px]
        max-w-[1000px] m-auto p-[40px_5%_72px] [font-variant-numeric:tabular-nums] [&_nav]:flex [&_nav]:justify-between
        [&_a]:text-(--mint-11) [&_p[data-healthy=true]]:text-(--mint-11) [&_h1]:text-[clamp(30px,5vw,44px)] [&_h1]:m-[40px_0_6px]
        [&_h1]:tracking-[-0.045em] [&_p]:text-(--soft) [&_dt]:text-(--soft) [&_thead]:text-(--soft)
        [&_p[data-healthy=false]]:text-(--amber-11) [&_h2]:m-[36px_0_8px] [&_h2]:text-[20px] [&_dl]:grid
        [&_dl]:grid-cols-[repeat(auto-fit,minmax(145px,1fr))] [&_dl]:gap-[12px] [&_dl]:m-[28px_0]
        [&_dl_div]:[border:1px_solid_var(--line)] [&_dl_div]:[background:var(--slate-2)] [&_dl_div]:rounded-[14px]
        [&_dl_div]:p-[16px] [&_dd]:m-[4px_0_0] [&_dd]:text-[28px] [&_dd]:font-[650] [&_section]:overflow-auto
        [&_section]:m-[12px_0] [&_table]:w-full [&_table]:border-collapse [&_table]:whitespace-nowrap
        [&_:is(td,th)]:p-[13px_10px] [&_:is(td,th)]:[border-bottom:1px_solid_var(--line)] [&_:is(td,th)]:text-right
        [&_th:first-child]:text-left [&_th:first-child]:pl-0"
      id="main"
    >
      <nav>
        <a href="/">
          <span>
            ← <Wordmark />
          </span>
        </a>
        <a href="/worker.json">View JSON ↗</a>
      </nav>
      <h1>Worker status</h1>
      <p role="status" data-healthy={!offline && data?.healthy}>
        {offline
          ? 'Update failed · showing last reading'
          : !data
            ? 'Waiting for the first reading'
            : data.healthy
              ? 'Both loops healthy'
              : !data.posts
                ? 'Waiting for the first RSS publication'
                : 'Waiting for a fresh heartbeat'}
        {data && ' · ' + time(data.asOf) + ' UTC'}
      </p>
      {data && (
        <>
          <dl>
            {Object.entries({
              'RSS articles': data.posts,
              'Page previews': data.previews,
              'Hosts with icons': data.hosts,
              'Ranked domains': data.ranks
            }).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{fmt(value)}</dd>
              </div>
            ))}
          </dl>
          <h2>Discovery</h2>
          <p>
            {fmt(data.sources.mapped)} of {fmt(data.sources.total)} sources linked to feeds ·{' '}
            {fmt(data.sources.pending)} awaiting discovery · {fmt(data.images)} distinct icons
          </p>
          <section aria-label="Work queues">
            <table>
              <thead>
                <tr>
                  <th>Queue</th>
                  <th>Checked</th>
                  <th>Due now</th>
                  <th>Failed</th>
                  <th>Next check</th>
                </tr>
              </thead>
              <tbody>
                {data.queues.map((q) => (
                  <tr key={q.kind}>
                    <th>{names[q.kind]}</th>
                    <td>
                      {fmt(q.checked)} / {fmt(q.total)}
                    </td>
                    <td>{fmt(q.due)}</td>
                    <td>{fmt(q.failed)}</td>
                    <td>
                      {q.next === null
                        ? '—'
                        : q.next <= data.asOf
                          ? 'Due'
                          : new Date(q.next).toISOString().slice(5, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <h2>Last active batches</h2>
          <section aria-label="Worker activity">
            <table>
              <thead>
                <tr>
                  <th>Loop</th>
                  <th>Heartbeat</th>
                  <th>Finished</th>
                  <th>Attempts</th>
                  <th>Failed</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['RSS', data.rss],
                    ['Metadata', data.metadata]
                  ] as const
                ).map(([name, loop]) => (
                  <tr key={name}>
                    <th>{name}</th>
                    <td>{time(loop.heartbeat)}</td>
                    <td>{time(loop.last?.finished ?? null)}</td>
                    <td>{loop.last?.attempts ?? '—'}</td>
                    <td>{loop.last?.failures ?? '—'}</td>
                    <td>{loop.last ? (loop.last.duration / 1000).toFixed(1) + ' s' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p>All times in UTC. Updates every 30 seconds. Failed jobs are retried automatically.</p>
        </>
      )}
    </main>
  )
}
