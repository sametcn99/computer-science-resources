import { rejectionReasons, minimumSample, type Summary } from '../metrics/schema'
import { card, day, fmt } from './format'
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
export function Diagnostics({ data }: { data: Summary }) {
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
export function PublisherQuality({ data }: { data: Summary }) {
  const redirects = data.lists.publisher_redirects ?? []
  const count = (source: string) => redirects.find((r) => r.label === source)?.n ?? 0
  const started = Date.parse(data.to) + day > data.publisherSince
  return (
    <section className={card + ' p-4 md:p-5'}>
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
      {data.measuredRssViews >= minimumSample && (
        <p className="text-sm mt-4! text-(--soft)">
          RSS · {((100 * data.measuredRssClicks) / data.measuredRssViews).toFixed(1)} publisher
          clicks from article pages per 100 article views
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
