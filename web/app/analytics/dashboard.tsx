'use client'
import { ArrowUpRight } from 'lucide-react'
import { minimumSample } from '../metrics/schema'
import { ActivityChart } from './activity-chart'
import { DateRangePicker } from './date-range-picker'
import { card, date, day, fmt, iso } from './format'
import { Comparison, MetricCards } from './metric-cards'
import { Breakdowns, TopContent } from './rankings'
import { useAnalytics } from './use-analytics'

export function Dashboard() {
  const { filters, update, today, from, to, issue, data, failed, retry } = useAnalytics()
  const since = data?.since
  const has = since != null && Date.parse(to) + day > since
  const status =
    issue ||
    (failed
      ? data
        ? 'Update failed. Showing the last reading.'
        : 'Analytics unavailable. Retrying automatically.'
      : !data
        ? 'Loading activity…'
        : !has
          ? 'No records for this period.'
          : '')
  return (
    <div className="[font-variant-numeric:tabular-nums]">
      <div className="flex flex-wrap justify-between items-start gap-3 mb-3 md:mb-5">
        <div>
          <h1 className="text-[28px]! md:text-[34px]! tracking-tight">Analytics</h1>
          <p className="mt-1! text-[12px] md:text-[13px] text-(--soft)">
            {filters ? (
              <>
                {from !== to && date(from) + ' – '}
                {date(to)}, {to.slice(0, 4)}
                {data && ' · ' + new Date(data.asOf).toISOString().slice(11, 19)} UTC
                {data &&
                  to === today &&
                  !failed &&
                  ' · ' + fmt(data.live) + (data.live === 1 ? ' view' : ' views') + ' in 5 min'}
              </>
            ) : (
              'Public activity across CSBuddy · UTC'
            )}
          </p>
        </div>
        {filters && (
          <DateRangePicker
            today={today}
            range={filters.range}
            from={from}
            to={to}
            onChange={(range) => update({ range })}
          />
        )}
      </div>
      <div className={'flex flex-wrap items-center gap-3 text-sm ' + (status ? 'mb-3' : '')}>
        <p role="status" className={failed || issue ? 'text-(--amber-11)' : 'text-(--soft)'}>
          {status}
        </p>
        {failed && (
          <button type="button" className="min-h-[44px] text-(--accent)" onClick={retry}>
            Retry now
          </button>
        )}
      </div>
      {!data && !failed && !issue && (
        <div aria-hidden className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={card + ' h-24 md:h-32'} />
          ))}
          <div className={card + ' col-span-full h-[360px]'} />
        </div>
      )}
      {filters && data && has && (
        <>
          <MetricCards data={data} />
          {since > Date.parse(from) && (
            <p className="mt-2! text-[12px] text-(--amber-11)">
              Partial period · Tracking began {date(iso(since))} at{' '}
              {new Date(since).toISOString().slice(11, 16)} UTC.
            </p>
          )}
          {data.publisherSince > Date.parse(from) && (
            <p className="mt-2! text-[12px] text-(--amber-11)">
              RSS article button counts start {date(iso(data.publisherSince))}. See Publishers.
            </p>
          )}
          <div
            className="grid grid-cols-1 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-3 md:gap-4 mt-3 md:mt-4"
            key={from + to}
          >
            <ActivityChart
              data={data}
              metric={filters.metric}
              onChange={(metric) => update({ metric })}
            />
            <TopContent data={data} rank={filters.rank} onChange={(rank) => update({ rank })} />
          </div>
          {data.previous ? (
            <Comparison data={data} />
          ) : (
            <p className="mt-3! text-[12px] text-(--soft)">
              Comparisons require two complete tracked periods within 90 days.{' '}
              {to === today
                ? 'Choose a past range under Custom.'
                : 'Earlier data is unavailable for this range.'}
            </p>
          )}
          <Breakdowns
            key={from + to + 'breakdowns'}
            data={data}
            tab={filters.tab}
            onChange={(tab) => update({ tab })}
          />
        </>
      )}
      <details className={card + ' mt-6 px-4 py-2 text-[13px] text-(--soft) leading-relaxed'}>
        <summary className="min-h-[44px] content-center cursor-pointer font-medium text-(--slate-12)">
          How we count
        </summary>
        <p className="max-w-3xl">
          Each recorded page load or navigation counts once. Repeat visits count again. RSS article
          views are included in page views. We count actions without identifying people or sessions.
          Blocked measurement can miss views. The live count covers the latest five minute buckets
          and refreshes every five seconds while this page is visible.
        </p>
        <p className="mt-2! max-w-3xl">
          CSBuddy uses its own counters. Trends cover up to 90 UTC dates. Article rankings include
          available posts for up to 30 days. Bars in rankings are relative to the largest visible
          count. Audience and feature breakdowns hide groups below five events. Rates require at
          least {minimumSample} observations in the denominator.
        </p>
        <p className="mt-2! max-w-3xl">
          Inspect the chart with a pointer or the arrow, Home and End keys. Stripes mark incomplete
          intervals and unavailable history. Publisher clicks before article tracking cover catalog
          and RSS list links only. Choose Coverage to compare HTML navigations with browser loads
          and inspect delivery.
        </p>
        <a className="inline-flex! gap-1 min-h-[44px] text-(--accent)" href="/privacy#metrics">
          Privacy <ArrowUpRight aria-hidden />
        </a>
      </details>
    </div>
  )
}
