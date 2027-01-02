import { useState } from 'react'
import { minimumSample, type Summary } from '../metrics/schema'
import { card, date, day, fmt, metrics, type Metric, select } from './format'
import { Diagnostics } from './diagnostics'

type Props = { data: Summary } & (
  | { coverage: true }
  | { coverage?: false; metric: Metric; onChange: (metric: Metric) => void }
)
const hatch =
  'bg-[repeating-linear-gradient(-45deg,var(--violet-11)_0_3px,var(--violet-8)_3px_6px)]'
const missing = 'bg-[repeating-linear-gradient(-45deg,var(--slate-4)_0_2px,transparent_2px_6px)]'

export function ActivityChart(props: Props) {
  const { data, coverage } = props
  const [selection, setSelection] = useState<number>()
  const hourly = !!data.hourly.length
  const rows = hourly ? data.hourly : data.daily
  const key = coverage ? 'html' : props.metric
  const last = rows.length - 1
  const index = Math.min(selection ?? last, last)
  const start = coverage ? data.qualitySince : data.since!
  const stepMs = hourly ? day / 24 : day
  const intervals = rows.map((r) => {
    const time = Date.parse(r.day)
    const available = time + stepMs > start
    const partial =
      available &&
      (time < start ||
        time + stepMs > data.asOf ||
        (key === 'clicks' && time < data.publisherSince))
    const label = hourly ? r.day.slice(11, 16) : date(r.day)
    const value = coverage
      ? fmt(r.html) + ' HTML · ' + fmt(r.documents) + ' JS'
      : fmt(r[key]) + ' ' + metrics[props.metric].toLowerCase()
    return {
      r,
      label,
      available,
      partial,
      text: label + ' · ' + (available ? value + (partial ? ' · Partial' : '') : 'No data')
    }
  })
  const peak = Math.max(1, ...rows.map((r) => (coverage ? Math.max(r.html, r.documents) : r[key])))
  const unit = 10 ** Math.floor(Math.log10(peak / 3))
  const step = Math.ceil(
    Math.max(
      1,
      [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((n) => n * unit).find((n) => n >= peak / 3)!
    )
  )
  const height = (n: number) => ({ height: (100 * n) / (3 * step) + '%', minHeight: n ? 2 : 0 })
  const ticks =
    rows.length === 7
      ? rows.map((_, i) => i)
      : [
          ...new Set([
            0,
            Math.round(last / 4),
            Math.round(last / 2),
            Math.round((3 * last) / 4),
            last
          ])
        ]
  const compact = Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
  const partial = intervals.some((r) => r.partial)
  const absent = intervals.some((r) => !r.available)
  return (
    <section className={card + ' flex flex-col p-3 md:p-5'}>
      <div className="flex justify-between items-center gap-2">
        <h2 className="text-[16px]! lg:text-[19px]! tracking-tight">
          {coverage ? 'Measurement coverage' : 'Activity'}
        </h2>
        {!coverage && (
          <select
            className={select}
            aria-label="Chart metric"
            value={props.metric}
            onChange={(e) => props.onChange(e.target.value as Metric)}
          >
            {Object.entries(metrics).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      {coverage && Date.parse(data.to) + day > data.qualitySince && (
        <div className="mt-3 text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <span className="flex gap-2 items-center">
              <span aria-hidden className="size-3 bg-sky-400 rounded-sm" />
              HTML navigations <strong>{fmt(data.html)}</strong>
            </span>
            <span className="flex gap-2 items-center">
              <span aria-hidden className="size-3 bg-(--mint-9) rounded-sm" />
              JS page loads <strong>{fmt(data.documents)}</strong>
            </span>
            <span>
              In-app views <strong>{fmt(data.spa)}</strong>
            </span>
            {data.html >= minimumSample && (
              <span>
                JS loads per 100 navigations{' '}
                <strong>{((100 * data.documents) / data.html).toFixed(1)}</strong>
              </span>
            )}
          </div>
          <p className="mt-2! text-[13px] leading-relaxed text-(--soft)">
            HTML counts candidate document requests. JS counts accepted full page loads. The chart
            excludes in-app views. Caching, automation and blocked scripts affect these independent
            totals. Their difference cannot measure lost visitors.
          </p>
        </div>
      )}
      <p className="mt-2! md:mt-4! text-[13px] text-(--soft)">{intervals[index].text}</p>
      <div className="relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-(--accent) ml-10 mt-4 flex-1 max-h-[240px] min-h-[126px] md:min-h-[176px]">
        {[0, 1, 2, 3].map((n) => (
          <div
            key={n}
            aria-hidden
            className="absolute w-full border-t border-dashed border-(--slate-6)"
            style={{ bottom: (n * 100) / 3 + '%' }}
          >
            <span className="absolute right-full mr-2 -translate-y-1/2 text-[11px] text-(--soft)">
              {compact.format(n * step)}
            </span>
          </div>
        ))}
        <div aria-hidden className="absolute inset-0 flex">
          {intervals.map(({ r, partial, available }, i) => (
            <div
              key={r.day}
              className={
                'relative flex flex-1 justify-center items-end rounded-t-sm ' +
                (i === index ? 'bg-(--slate-4) outline outline-(--slate-7) ' : '') +
                (!available ? missing : '')
              }
            >
              {available &&
                (coverage ? (
                  <>
                    <span
                      className="w-[40%] max-w-10 bg-sky-400 rounded-t-sm"
                      style={height(r.html)}
                    />
                    <span
                      className="w-[40%] max-w-10 bg-(--mint-9) rounded-t-sm"
                      style={height(r.documents)}
                    />
                    {partial && <span className={'absolute top-0 h-1 w-full ' + hatch} />}
                  </>
                ) : (
                  <span
                    className={
                      'w-[66%] max-w-16 rounded-t-sm ' +
                      (partial ? hatch : i === index ? 'bg-(--mint-9)' : 'bg-(--mint-10)')
                    }
                    style={height(r[key])}
                  />
                ))}
            </div>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          aria-label={coverage ? 'Inspect coverage' : 'Inspect activity'}
          aria-valuetext={intervals[index].text}
          className="absolute inset-0 m-0 w-full h-full cursor-crosshair opacity-0"
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' && !e.buttons) {
              const box = e.currentTarget.getBoundingClientRect()
              setSelection(
                Math.max(
                  0,
                  Math.min(last, Math.floor(((e.clientX - box.left) * rows.length) / box.width))
                )
              )
            }
          }}
          onChange={(e) => setSelection(e.currentTarget.valueAsNumber)}
        />
      </div>
      <div aria-hidden className="relative ml-10 mt-2 mb-2 md:mb-4 h-4 text-[11px] text-(--soft)">
        {ticks.map((i, n) => (
          <span
            key={i}
            style={{
              left: 'clamp(18px, ' + (100 * (i + 0.5)) / rows.length + '%, calc(100% - 18px))'
            }}
            className={
              'absolute -translate-x-1/2 whitespace-nowrap ' +
              (n % 2 && n !== ticks.length - 1 ? 'hidden md:block' : '')
            }
          >
            {intervals[i].label}
          </span>
        ))}
      </div>
      <div className="relative border-t border-(--line) text-[12px] text-(--soft)">
        <div className="min-h-[44px] flex flex-wrap items-center gap-x-3 pr-[118px]">
          {partial && (
            <span className="flex gap-1.5 items-center">
              <span className={'size-3 rounded-sm ' + hatch} />
              Partial
            </span>
          )}
          {absent && (
            <span className="flex gap-1.5 items-center">
              <span className={'size-3 rounded-sm ' + missing} />
              No data
            </span>
          )}
          {!absent && !partial && <span>Full intervals</span>}
        </div>
        <details>
          <summary className="absolute right-0 top-0 cursor-pointer leading-[44px] text-(--accent)">
            {hourly ? 'Hourly' : 'Daily'} figures
          </summary>
          <table className="w-full text-right text-[12px] [overflow-wrap:anywhere]">
            <caption className="text-left py-2">UTC · * Partial measurement</caption>
            <thead>
              <tr>
                <th className="text-left">{hourly ? 'Time' : 'Date'}</th>
                <th>{coverage ? 'HTML' : 'Views'}</th>
                <th>{coverage ? 'JS loads' : 'Publisher clicks'}</th>
                {!coverage && <th>Redirects</th>}
              </tr>
            </thead>
            <tbody>
              {intervals.map(({ r, available, partial }) => (
                <tr key={r.day}>
                  <th scope="row" className="text-left py-1 font-normal">
                    {hourly ? r.day.slice(11, 16) : r.day}
                    {partial ? ' *' : ''}
                  </th>
                  <td>{available ? fmt(coverage ? r.html : r.views) : '—'}</td>
                  <td>{available ? fmt(coverage ? r.documents : r.clicks) : '—'}</td>
                  {!coverage && <td>{available ? fmt(r.redirects) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
      {coverage && <Diagnostics data={data} />}
    </section>
  )
}
