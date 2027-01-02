import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { minimumSample, type Rank, type Summary } from '../metrics/schema'
import { card, fmt, rankings, type Ranking, select, tabs, type Tab, toggle } from './format'
import { PublisherQuality } from './diagnostics'
import { ActivityChart } from './activity-chart'

function List({ items = [], actions = false }: { items?: Rank[]; actions?: boolean }) {
  if (!items.length)
    return <p className="text-sm text-(--soft) py-6">No reportable activity in this period.</p>
  return (
    <ol className="list-none p-0! mb-0! mt-3! md:mt-4! space-y-3 md:space-y-4">
      {items.map(({ label, n, href }) => (
        <li
          key={href ?? label}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 items-baseline text-[13px] lg:text-[14px]"
        >
          {href ? (
            <a
              className="block! [overflow-wrap:anywhere] hover:text-(--accent) hover:underline"
              href={href}
            >
              {label}
              <ArrowUpRight aria-hidden className="inline ml-1 size-3.5!" />
            </a>
          ) : (
            <span className="[overflow-wrap:anywhere]">
              {actions && label.startsWith('start ') ? 'Start · ' + label.slice(6) : label}
            </span>
          )}
          <strong className="font-semibold">{fmt(n)}</strong>
          <span aria-hidden className="col-span-2 rounded-full h-1 bg-(--slate-5)">
            <span
              className="block h-full rounded-full bg-(--mint-9)"
              style={{ width: (100 * n) / items[0].n + '%' }}
            />
          </span>
        </li>
      ))}
    </ol>
  )
}

export function TopContent({
  data,
  rank,
  onChange
}: {
  data: Summary
  rank: Ranking
  onChange: (key: Ranking) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const items = data.lists[rank] ?? []
  return (
    <section className={card + ' p-3 md:p-5'}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px]! lg:text-[19px]! tracking-tight">Top by views</h2>
        <select
          aria-label="Rank content by views"
          className={select + ' max-w-[52%]!'}
          value={rank}
          onChange={(e) => {
            setExpanded(false)
            onChange(e.target.value as Ranking)
          }}
        >
          {Object.entries(rankings).map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {rank === 'posts' && (
        <p className="mt-2! text-[12px] text-(--soft)">
          Available articles from the last 30 days only.
        </p>
      )}
      <List items={expanded ? items : items.slice(0, 5)} />
      {items.length > 5 && (
        <button
          type="button"
          aria-expanded={expanded}
          className="mt-4 w-full min-h-[44px] rounded-lg text-[13px] text-(--accent) border border-solid border-(--line)! hover:bg-(--slate-3)"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show first 5' : 'Show all ' + items.length}
        </button>
      )}
    </section>
  )
}

const groups = {
  Content: {
    outbound: 'Resources · publisher clicks',
    clicks: 'Publisher clicks by source',
    opened: 'Resource links opened',
    placements: 'Catalog link placements'
  },
  Traffic: {
    traffic: 'Referrers',
    campaigns: 'Campaigns',
    navigation: 'Navigation',
    requests: 'Origin requests · selected routes'
  },
  Devices: {
    devices: 'Device types',
    browsers: 'Browser families',
    systems: 'Operating systems',
    countries: 'Countries · ISO codes'
  },
  Engagement: {
    events: 'Feature and content actions',
    duration: 'Visible time per page',
    depth: 'Maximum scroll depth'
  }
}

export function Breakdowns({
  data,
  tab,
  onChange
}: {
  data: Summary
  tab: Tab
  onChange: (t: Tab) => void
}) {
  return (
    <section className="mt-6">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h2 className="text-[19px]! tracking-tight">Breakdowns</h2>
        <div className="grid grid-cols-3 w-full sm:w-auto sm:flex sm:flex-wrap gap-1 max-359:grid-cols-2">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              className={toggle + ' max-620:px-1'}
              aria-pressed={tab === t}
              onClick={() => onChange(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === 'Coverage' ? (
        <ActivityChart data={data} coverage />
      ) : tab === 'Publishers' ? (
        <PublisherQuality data={data} />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {Object.entries(groups[tab]).map(([k, title]) => (
            <section key={k} className={card + ' p-4 md:p-5'}>
              <h3 className="text-[16px]!">{title}</h3>
              <List items={data.lists[k]} actions={k === 'events'} />
            </section>
          ))}
          {tab === 'Engagement' && (
            <section className={card + ' p-4 md:p-5'}>
              <h3 className="text-[16px]!">Catalog searches</h3>
              <p className="text-2xl font-semibold my-3!">{fmt(data.searches)}</p>
              <p className="text-sm text-(--soft)">
                {data.searches >= minimumSample
                  ? ((100 * data.empty) / data.searches).toFixed(1) + '% without results'
                  : 'The no-results rate requires at least ' + minimumSample + ' searches.'}
              </p>
            </section>
          )}
        </div>
      )}
    </section>
  )
}
