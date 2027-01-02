import { ChartNoAxesColumn, MousePointer2, Rss, Search } from 'lucide-react'
import { minimumSample, type Summary } from '../metrics/schema'
import { card, fmt, day } from './format'
export function Comparison({ data }: { data: Summary }) {
  const comparableClicks = Date.parse(data.from) - data.daily.length * day >= data.publisherSince
  if (!data.previous) return null
  return (
    <details className={card + ' px-4 py-1 mt-4 text-sm [overflow-wrap:anywhere]'}>
      <summary className="cursor-pointer min-h-[44px] content-center">
        Compare with the preceding {data.daily.length} {data.daily.length === 1 ? 'day' : 'days'}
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
                  {k === 'views' ? 'Page views' : k === 'clicks' ? 'Publisher clicks' : 'Searches'}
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
  )
}
export function MetricCards({ data }: { data: Summary }) {
  const previous = data.previous?.views
  const change =
    previous && previous >= minimumSample && data.views >= minimumSample
      ? (data.views / previous - 1) * 100
      : null
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 lg:gap-4">
      {(
        [
          [
            'Page views',
            data.views,
            ChartNoAxesColumn,
            change === null
              ? 'Includes repeat views'
              : (change > 0 ? '+' : '') + change.toFixed(1) + '% vs previous period'
          ],
          ['RSS article views', data.rssViews, Rss, 'Included in page views'],
          ['Publisher clicks', data.clicks, MousePointer2, 'Catalog and RSS actions'],
          ['Searches', data.searches, Search, 'Catalog searches']
        ] as const
      ).map(([label, n, Icon, note]) => (
        <div key={label} className={card + ' p-3 md:p-4 lg:p-5'}>
          <div className="flex items-center gap-1.5 text-[13px] lg:text-[14px] font-medium">
            <Icon aria-hidden className="text-(--accent) max-359:hidden size-4! lg:size-[18px]!" />
            {label}
          </div>
          <strong className="block text-[26px] lg:text-[32px] tracking-tight font-semibold mt-1 leading-tight [overflow-wrap:anywhere]">
            {fmt(n)}
          </strong>
          <div className="mt-1 text-[12px] text-(--soft) max-md:sr-only">{note}</div>
        </div>
      ))}
    </div>
  )
}
