'use client'
import { useEffect, useState } from 'react'
import { ArrowUpRight, ChartNoAxesColumn, MousePointer2, Activity, Search } from 'lucide-react'
import { rejectionReasons, minimumSample, type Rank, type Summary } from '../metrics/schema'

const day = 86400000
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const date = (s: string) =>
  new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fmt = (n: number) => n.toLocaleString('en-US')
const sections = {
  Overview: [
    ['views', 'Pages · views'],
    ['resources', 'Resources · views'],
    ['categories', 'Categories · views'],
    ['posts', 'RSS articles · views']
  ],
  Content: [
    ['outbound', 'Resources · publisher clicks'],
    ['clicks', 'Publisher clicks by source'],
    ['opened', 'Resource links opened'],
    ['placements', 'Catalog link placements']
  ],
  Traffic: [
    ['traffic', 'Referrers'],
    ['campaigns', 'Campaigns'],
    ['navigation', 'Navigation'],
    ['requests', 'Origin requests · selected routes']
  ],
  Devices: [
    ['devices', 'Device types'],
    ['browsers', 'Browser families'],
    ['systems', 'Operating systems'],
    ['countries', 'Countries · ISO codes']
  ],
  Engagement: [
    ['events', 'Feature and content actions'],
    ['duration', 'Visible time per page'],
    ['depth', 'Maximum scroll depth']
  ]
}
type Tab = keyof typeof sections
const card = 'border border-solid border-(--line) rounded-2xl bg-(--slate-2)'
function Ranking({ title, items = [] }: { title: string; items?: Rank[] }) {
  return (
    <section className={card + ' p-5 min-w-0'}>
      <h2 className="mb-4! text-base!">{title}</h2>
      {items.length ? (
        <ol className="space-y-1.5">
          {items.map(({ label, n, href }, i) => (
            <li
              key={href ?? label + i}
              className="relative flex items-center px-2.5 h-9 gap-3 text-sm"
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-md bg-(--mint-4) opacity-60"
                style={{ width: (100 * n) / items[0].n + '%' }}
              />
              {href ? (
                <a
                  href={href}
                  title={label}
                  className="relative min-w-0 items-center hover:underline"
                >
                  <span className="truncate">{label}</span>
                  <ArrowUpRight aria-hidden className="shrink-0 ml-1 size-3.5!" />
                </a>
              ) : (
                <span className="relative truncate" title={label}>
                  {title === 'Feature and content actions' && label.startsWith('start ')
                    ? 'Start · ' + label.slice(6)
                    : label}
                </span>
              )}
              <strong className="ml-auto relative">{fmt(n)}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-(--soft) py-6">No reportable activity in this period.</p>
      )}
    </section>
  )
}
function Outcomes({
  title,
  items,
  help
}: {
  title: string
  items: [string, number | null][]
  help: string
}) {
  return (
    <section className="min-w-0">
      <h3 className="text-base! mb-2! font-semibold">{title}</h3>
      <p className="text-xs text-(--soft) leading-relaxed">{help}</p>
      <dl className="mt-3! text-sm">
        {items.map(([label, n]) =>
          n === null ? null : (
            <div key={label} className="flex justify-between gap-3 py-2 border-t border-(--line)">
              <dt>{label}</dt>
              <dd className="font-semibold">{fmt(n)}</dd>
            </div>
          )
        )}
      </dl>
    </section>
  )
}
function Breakdown({ data }: { data: Summary }) {
  const x = data.details
  if (!x || Date.parse(data.to) + day <= data.detailsSince)
    return (
      <p className="mt-5! text-sm text-(--soft)">
        Detailed diagnostics were unavailable during this period.
      </p>
    )
  const classified = rejectionReasons.reduce((n, k) => n + x[k], 0)
  const earlier = Math.max(0, data.delivery.rejected - classified)
  const failures = x.clientError + x.serverError
  return (
    <section className="mt-6 pt-5 border-t border-(--line)">
      <h3 className="font-semibold text-lg!">Request diagnostics</h3>
      <p className="text-xs text-(--soft) mt-1! leading-relaxed">
        Breakdowns start {new Date(data.detailsSince).toISOString().slice(0, 16).replace('T', ' ')}{' '}
        UTC. Totals above can include earlier activity.
      </p>
      <div className="my-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(
          [
            ['Classified rejections', classified],
            ['With crawler signature', x.crawlerRejections],
            ['Failed document responses', failures]
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="px-4 py-3 rounded-xl bg-(--slate-3)">
            <div className="text-xs text-(--soft)">{label}</div>
            <strong className="text-xl">{fmt(n)}</strong>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
        <Outcomes
          title="Rejection reasons"
          help="One reason per rejected event. Crawler signatures overlap these reasons and can be imitated."
          items={[
            ['Missing origin', x.missingOrigin],
            ['Null origin', x.nullOrigin],
            ['Origin mismatch', x.originMismatch],
            ['Fetch context mismatch', x.fetchMismatch],
            ['Invalid payload', x.invalidPayload],
            ['Invalid event', x.invalidEvent],
            ['Unknown resource or article', x.unknownResource],
            ['Without a recorded reason', earlier]
          ]}
        />
        <Outcomes
          title="Filtered events"
          help="Events excluded after validation. The remaining total includes earlier events and other exclusions."
          items={[
            ['Known crawlers', x.filteredCrawler],
            ['Automation tools', x.filteredAutomation],
            ['Prefetch or framework data', x.filteredPrefetch],
            [
              'Other or earlier',
              Math.max(
                0,
                data.delivery.filtered -
                  x.filteredCrawler -
                  x.filteredAutomation -
                  x.filteredPrefetch
              )
            ]
          ]}
        />
        <Outcomes
          title="Document traffic"
          help="Selected page routes. A full same-site referrer path can indicate automation. Flagged candidates remain eligible for views."
          items={[
            ['HTML candidates', x.candidates],
            ['Of these, suspected automation', x.suspected],
            ['Known crawlers', x.crawlerRequests],
            ['Automation tools', x.automatedRequests],
            ['Prefetch or previews', x.prefetchRequests]
          ]}
        />
        <Outcomes
          title="Document responses"
          help="Completed responses to browser document requests at the app. Cache hits at the edge, upstream failures and interrupted connections may be absent."
          items={[
            ['Successful · 2xx', x.successful],
            ['Not modified · 304', x.notModified],
            ['Redirects · other 3xx', x.redirected],
            ['Client errors · 4xx', x.clientError],
            ['Server errors · 5xx', x.serverError],
            ['Other responses', x.otherResponse]
          ]}
        />
      </div>
    </section>
  )
}
function Diagnostics({ data }: { data: Summary }) {
  const { delivery: d, redirects: r } = data
  if (Date.parse(data.to) + day <= data.qualitySince)
    return (
      <p className="mt-5! text-sm text-(--soft)">
        Delivery diagnostics were unavailable during this period.
      </p>
    )
  return (
    <div className="mt-6 border-t border-(--line) pt-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-7 md:gap-12">
        <Outcomes
          title="Event delivery"
          help="Attempts received by the page and RSS collectors, including feature actions. A retry can produce a second attempt."
          items={[
            ['Accepted', d.accepted],
            ['Duplicates', d.duplicate],
            ['Filtered', d.filtered],
            ['Rejected', d.rejected],
            ['Rate limited', d.limited],
            ['Write failures', d.failed]
          ]}
        />
        <Outcomes
          title="RSS redirects"
          help="Navigation headers qualify a redirect for diagnostics. They cannot confirm a button press. Unverified links still open."
          items={[
            ['Counted redirects', r.counted],
            ['Automation or previews', r.automatic],
            ['Unverified requests', r.unverified],
            ['Write failures', r.error]
          ]}
        />
      </div>
      <p className="mt-4! text-xs text-(--soft)">
        Diagnostics available from{' '}
        {new Date(data.qualitySince).toISOString().slice(0, 16).replace('T', ' ')} UTC. Requests
        blocked before reaching CSBuddy cannot appear here.
      </p>
      <Breakdown data={data} />
    </div>
  )
}
function PublisherQuality({ data }: { data: Summary }) {
  const redirects = data.lists.publisher_redirects ?? []
  const count = (source: string) => redirects.find((r) => r.label === source)?.n ?? 0
  const started = Date.parse(data.to) + day > data.publisherSince
  return (
    <section className={card + ' p-5 mb-5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg!">Publisher traffic quality</h2>
        <strong className="text-sm text-(--accent)">
          {fmt(data.publisherRedirects)} counted redirects
        </strong>
      </div>
      <p className="text-sm text-(--soft) mt-2! leading-relaxed">
        Publisher clicks come from browser actions on catalog and RSS links. A single action can
        also trigger a redirect. Direct links and automated requests can produce redirects without a
        click.
      </p>
      {Date.parse(data.from) < data.publisherSince && (
        <p className="mt-3! rounded-lg bg-(--slate-3) p-3 text-sm">
          Article button measurement started{' '}
          {new Date(data.publisherSince).toISOString().slice(0, 16).replace('T', ' ')} UTC. Earlier
          click totals cover catalog and RSS list links only. We show the{' '}
          {fmt(data.legacyRedirects)} earlier redirects separately. Their original counts are
          preserved.
        </p>
      )}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
        <Outcomes
          title="RSS actions"
          help="Article views and button clicks can repeat. Website opens count once per browser and article in 30 minutes. Earlier periods may have partial open data."
          items={[
            ['Article views', data.rssViews],
            ['Article button clicks', started ? data.rssClicks : null],
            ['Credited website opens', data.websiteOpens.credited],
            ['Repeat website opens', data.websiteOpens.repeat]
          ]}
        />
        <Outcomes
          title="Redirect sources"
          help="Sources come from the link. Older detail links included unknown sources. Filtered requests are excluded from the counted total."
          items={[
            ['Article detail', started ? count('detail') : null],
            ['Unknown source', started ? count('unknown') : null],
            ['Telegram', count('telegram')],
            ['Discord', count('discord')],
            ['Earlier detail or unknown', count('legacy') || null]
          ]}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-(--soft)">
        <span>Automation or previews excluded · {fmt(data.redirects.automatic)}</span>
        <span>Unverified redirects excluded · {fmt(data.redirects.unverified)}</span>
        {started && (
          <span>
            Social opens since the change · {fmt(data.socialOpens.credited)} credited ·{' '}
            {fmt(data.socialOpens.repeat)} repeats
          </span>
        )}
      </div>
    </section>
  )
}

function Chart({ data }: { data: Summary }) {
  const [selected, setSelected] = useState<number>()
  const [metric, setMetric] = useState('Page views')
  const coverage = metric === 'Coverage'
  const hourly = data.hourly.length > 0
  const rows = hourly ? data.hourly : data.daily
  const label = (s: string) => (hourly ? s.slice(11, 16) : date(s))
  const key =
    metric === 'Publisher clicks'
      ? 'clicks'
      : metric === 'Publisher redirects'
        ? 'redirects'
        : coverage
          ? 'html'
          : 'views'
  const max = Math.max(1, ...rows.map((r) => (coverage ? Math.max(r.html, r.documents) : r[key])))
  const step = Math.max(1, Math.ceil(max / 4))
  const i = selected !== undefined && selected < rows.length ? selected : rows.length - 1
  const available = (s: string) =>
    data.since !== null &&
    Date.parse(s) + (hourly ? 3600000 : day) > (coverage ? data.qualitySince : data.since)
  return (
    <section className={card + ' p-5 my-5'}>
      <div className="flex items-center flex-wrap gap-3 justify-between mb-6">
        <div className="flex gap-x-5 gap-y-2 flex-wrap text-sm">
          {['Page views', 'Publisher clicks', 'Publisher redirects', 'Coverage'].map((label) => (
            <button
              type="button"
              key={label}
              aria-pressed={metric === label}
              onClick={() => setMetric(label)}
              className="text-(--soft) aria-pressed:text-(--accent) font-semibold"
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-sm text-(--soft)">
          {label(rows[i].day)} ·{' '}
          <strong className="text-(--slate-12)">
            {available(rows[i].day)
              ? coverage
                ? fmt(rows[i].html) + ' HTML · ' + fmt(rows[i].documents) + ' JS'
                : fmt(rows[i][key])
              : 'No data'}
          </strong>
        </span>
      </div>
      {coverage && Date.parse(data.to) + day > data.qualitySince && (
        <div className="mb-5 text-sm">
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
              In-app views <strong>{fmt(data.spa ?? 0)}</strong>
            </span>
            {data.html >= minimumSample && (
              <span>
                JS loads per 100 navigations{' '}
                <strong>{((100 * data.documents) / data.html).toFixed(1)}</strong>
              </span>
            )}
          </div>
          <p className="mt-2! text-xs leading-relaxed text-(--soft)">
            HTML counts candidate document requests. JS counts accepted full page loads. The chart
            excludes in-app views. These independent totals cannot measure lost visitors. Caching,
            automation, blocked scripts and missing headers affect coverage.
          </p>
        </div>
      )}
      <div className="relative h-44 ml-12 mb-3">
        {[0, 1, 2, 3, 4].map((k) => (
          <div
            key={k}
            style={{ bottom: 25 * k + '%' }}
            className="absolute w-full border-t border-dashed border-(--line)"
          >
            <span className="absolute right-full mr-3 -translate-y-1/2 text-xs text-(--soft)">
              {Intl.NumberFormat('en', { notation: 'compact' }).format(step * k)}
            </span>
          </div>
        ))}
        <div className="absolute inset-0 flex" onPointerLeave={() => setSelected(undefined)}>
          {rows.map((r, index) => (
            <div
              key={r.day}
              onPointerEnter={() => setSelected(index)}
              onPointerDown={() => setSelected(index)}
              className="relative flex-1 flex items-end justify-center hover:bg-(--slate-3)"
            >
              {available(r.day) && coverage ? (
                <>
                  <span
                    className="w-[42%] max-w-10 bg-sky-400 rounded-t-sm"
                    style={{ height: (100 * r.html) / (4 * step) + '%', minHeight: r.html ? 3 : 0 }}
                  />
                  <span
                    className="w-[42%] max-w-10 bg-(--mint-9) rounded-t-sm"
                    style={{
                      height: (100 * r.documents) / (4 * step) + '%',
                      minHeight: r.documents ? 3 : 0
                    }}
                  />
                </>
              ) : available(r.day) ? (
                <span
                  className="w-[78%] max-w-20 rounded-t-sm bg-(--mint-9) [div:hover>&]:bg-(--mint-11)"
                  style={{ height: (100 * r[key]) / (4 * step) + '%', minHeight: r[key] ? 3 : 0 }}
                />
              ) : (
                <span className="w-full h-full opacity-30 bg-(--slate-4)" />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-12 flex justify-between text-xs text-(--soft)">
        {[...new Set([0, Math.floor(rows.length / 2), rows.length - 1])].map((index) => (
          <span key={index}>{label(rows[index].day)}</span>
        ))}
      </div>
      <details className="mt-4 text-xs text-(--soft)">
        <summary className="cursor-pointer">{hourly ? 'Hourly' : 'Daily'} figures · UTC</summary>
        <table className="mt-3 w-full text-right">
          <thead>
            <tr>
              <th className="text-left">Date</th>
              <th>{coverage ? 'HTML' : 'Views'}</th>
              <th>{coverage ? 'JS loads' : 'Publisher clicks'}</th>
              {!coverage && <th>Redirects</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.day}>
                <td className="text-left py-1">{hourly ? label(r.day) : r.day}</td>
                <td>{available(r.day) ? fmt(coverage ? r.html : r.views) : '—'}</td>
                <td>{available(r.day) ? fmt(coverage ? r.documents : r.clicks) : '—'}</td>
                {!coverage && <td>{available(r.day) ? fmt(r.redirects) : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {coverage && <Diagnostics data={data} />}
    </section>
  )
}
export function Dashboard() {
  const [range, setRange] = useState(7)
  const [today, setToday] = useState(() => iso(Date.now()))
  const [from, setFrom] = useState(() => iso(Date.now() - 6 * day))
  const [to, setTo] = useState(today)
  const [tab, setTab] = useState<Tab>('Overview')
  const [state, setState] = useState<{ key: string; data?: Summary; failed?: boolean }>({ key: '' })
  const earliest = iso(Date.parse(today) - 89 * day)
  const first = range ? iso(Date.parse(today) - (range - 1) * day) : from
  const last = range ? today : to
  const valid = first >= earliest && last <= today && first <= last
  const key = first + '|' + last
  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    let busy = false
    async function refresh() {
      if (document.hidden || busy) return
      busy = true
      setToday(iso(Date.now()))
      const pending = new AbortController()
      const cancel = () => pending.abort()
      controller.signal.addEventListener('abort', cancel, { once: true })
      const deadline = setTimeout(cancel, 8500)
      try {
        const res = await fetch('/api/analytics/summary?from=' + first + '&to=' + last, {
          credentials: 'omit',
          signal: pending.signal
        })
        if (!res.ok) throw Error()
        const data: Summary = await res.json()
        if (!data.publisherSince) throw Error('Publisher breakdown unavailable')
        if (!controller.signal.aborted) setState({ key, data })
      } catch {
        if (!controller.signal.aborted)
          setState((s) => ({ key, failed: true, data: s.key === key ? s.data : undefined }))
      } finally {
        clearTimeout(deadline)
        controller.signal.removeEventListener('abort', cancel)
        busy = false
      }
    }
    void refresh()
    const timer = setInterval(refresh, 5000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [key, first, last, valid])
  const data = state.key === key ? state.data : undefined
  const failed = state.key === key && state.failed
  const comparableClicks =
    data && Date.parse(first) - data.daily.length * day >= data.publisherSince
  const has = data && data.since !== null && Date.parse(last) + day > data.since
  return (
    <div className="[font-variant-numeric:tabular-nums]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl! tracking-tight">Analytics</h1>
          <p className="mt-2! text-sm text-(--soft)">
            Public traffic and activity across CSBuddy · UTC
          </p>
        </div>
        <div className="flex flex-wrap rounded-xl p-1 bg-(--slate-3)">
          {[1, 7, 30, 90, 0].map((n) => (
            <button
              type="button"
              key={n}
              className="px-3 py-2 text-sm rounded-lg aria-pressed:bg-(--slate-6)! aria-pressed:text-(--accent) hover:text-(--accent)"
              aria-pressed={range === n}
              onClick={() => setRange(n)}
            >
              {n === 1 ? 'Today' : n ? n + 'D' : 'Custom'}
            </button>
          ))}
        </div>
      </div>
      {!range && (
        <div className="flex gap-4 flex-wrap mt-4 text-sm justify-end">
          {['From', 'To'].map((label, n) => (
            <label key={label}>
              {label}{' '}
              <input
                className="border border-solid border-(--line)! p-2 rounded-lg"
                type="date"
                value={n ? to : from}
                min={earliest}
                max={today}
                onChange={(e) => (n ? setTo : setFrom)(e.target.value)}
              />
            </label>
          ))}
        </div>
      )}
      <p role="status" className="text-xs text-(--soft) my-5!">
        {!valid
          ? 'Choose dates within the last 90 days.'
          : failed
            ? data
              ? 'Update failed · showing the last reading from ' +
                new Date(data.asOf).toISOString().slice(11, 19)
              : 'Analytics unavailable. Retrying automatically.'
            : !data
              ? 'Loading activity…'
              : !has
                ? 'No records for this period.'
                : 'Updated ' +
                  new Date(data.asOf).toISOString().slice(11, 19) +
                  ' UTC · ' +
                  (data.since && data.since > Date.parse(first)
                    ? 'Tracking since ' + date(iso(data.since)) + ' · partial period'
                    : 'CSBuddy Native Analytics')}
      </p>
      {data && valid && has && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Page views',
                n: data.views,
                icon: ChartNoAxesColumn,
                note:
                  data.previous &&
                  data.previous.views >= minimumSample &&
                  data.views >= minimumSample
                    ? ((data.views / data.previous.views - 1) * 100).toFixed(1) +
                      '% vs previous period'
                    : 'Includes repeat views'
              },
              { label: 'Last 5 minutes', n: data.live, icon: Activity, note: 'Refreshes every 5s' },
              {
                label: 'Publisher clicks',
                n: data.clicks,
                icon: MousePointer2,
                note: 'Catalog and RSS browser actions'
              },
              {
                label: 'Searches',
                n: data.searches,
                icon: Search,
                note:
                  data.searches >= minimumSample
                    ? ((100 * data.empty) / data.searches).toFixed(1) + '% without results'
                    : 'Catalog searches'
              }
            ].map(({ label, n, icon: Icon, note }) => (
              <div key={label} className={card + ' p-4 md:p-5'}>
                <div className="flex gap-2 items-center text-sm">
                  <Icon aria-hidden className="text-(--accent) shrink-0" />
                  {label}
                </div>
                <div className="text-3xl font-semibold my-2">{fmt(n)}</div>
                <div className="text-xs text-(--soft)">{note}</div>
              </div>
            ))}
          </div>
          {data.measuredRssViews >= minimumSample && (
            <p className="text-sm mt-4! text-(--soft)">
              RSS · {((100 * data.measuredRssClicks) / data.measuredRssViews).toFixed(1)} publisher
              clicks from article pages per 100 article views
            </p>
          )}
          {data.previous && (
            <details className={card + ' p-4 mt-4 text-sm'}>
              <summary className="cursor-pointer">
                Compare with the preceding {data.daily.length}{' '}
                {data.daily.length === 1 ? 'day' : 'days'}
              </summary>
              <table className="mt-3 w-full text-right">
                <thead>
                  <tr>
                    <th className="text-left">Metric</th>
                    <th>Selected</th>
                    <th>Previous</th>
                  </tr>
                </thead>
                <tbody>
                  {(['views', 'clicks', 'searches'] as const)
                    .filter((k) => k !== 'clicks' || comparableClicks)
                    .map((k) => (
                      <tr key={k}>
                        <th className="text-left font-normal">
                          {k === 'views'
                            ? 'Page views'
                            : k === 'clicks'
                              ? 'Publisher clicks'
                              : 'Searches'}
                        </th>
                        <td>{fmt(data[k])}</td>
                        <td>{fmt(data.previous![k])}</td>
                      </tr>
                    ))}
                  {comparableClicks && (
                    <tr>
                      <th className="text-left font-normal">Clicks per 100 views</th>
                      {[data, data.previous].map((r) => (
                        <td key={r === data ? 'now' : 'prior'}>
                          {r.views >= minimumSample ? ((100 * r.clicks) / r.views).toFixed(1) : '—'}
                        </td>
                      ))}
                    </tr>
                  )}
                  <tr>
                    <th className="text-left font-normal">No results</th>
                    {[data, data.previous].map((r) => (
                      <td key={r === data ? 'now' : 'prior'}>
                        {r.searches >= minimumSample
                          ? ((100 * r.empty) / r.searches).toFixed(1) + '%'
                          : '—'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              {!comparableClicks && (
                <p className="mt-3!">
                  Click comparisons require two full periods with article button tracking.
                </p>
              )}
              <p className="mt-3!">
                Top resource · {data.lists.resources?.[0]?.label ?? '—'} · previously{' '}
                {data.previous.top?.label ?? '—'}
              </p>
            </details>
          )}
          <Chart data={data} />
          <PublisherQuality data={data} />
          <div className="flex flex-wrap gap-x-5 gap-y-2 mb-4 text-sm">
            {(Object.keys(sections) as Tab[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className="py-2 text-(--soft) aria-pressed:text-(--accent) aria-pressed:shadow-[0_2px_var(--accent)]"
              >
                {k}
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sections[tab].map(([k, title]) => (
              <Ranking key={k} title={title} items={data.lists[k]} />
            ))}
          </div>
        </>
      )}
      <section className="mt-7 text-sm text-(--soft) leading-relaxed max-w-3xl">
        <h2 className="text-base! mb-2!">How we count</h2>
        <p>
          Each recorded page load or navigation counts once. Repeat visits count again. We count
          actions without identifying people or sessions. Page views can be missed if measurement is
          blocked. The live figure covers the latest five minute buckets. Choose Coverage to compare
          server and browser counts and inspect event delivery. Rates require at least{' '}
          {minimumSample} observations in the denominator.
        </p>
        <p className="mt-2!">
          This dashboard uses CSBuddy counters only. Trends cover up to 90 days. Article rankings
          include available posts for up to 30 days. Shaded dates precede tracking. Audience and
          feature breakdowns hide groups below five events.{' '}
          <a className="inline-flex! text-(--accent)" href="/privacy#metrics">
            Privacy <ArrowUpRight aria-hidden />
          </a>
        </p>
      </section>
    </div>
  )
}
