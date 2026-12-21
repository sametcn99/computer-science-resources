'use client'
import { useRef, useState } from 'react'
import { Search, ArrowUpRight, CheckCircle2, CircleSlash } from 'lucide-react'
import { FeedResults } from './discovery'
import { inspect } from './check'

type Result = Awaited<ReturnType<typeof inspect>>
function Access({ label, allowed }: { label: string; allowed: boolean }) {
  const Icon = allowed ? CheckCircle2 : CircleSlash
  return (
    <div className="rounded-xl border border-(--line) p-3">
      <dt className="text-sm">{label}</dt>
      <dd
        className={
          'mt-1 flex items-center gap-2 font-semibold ' +
          (allowed ? 'text-(--mint-11)' : 'text-(--text)')
        }
      >
        <Icon aria-hidden="true" className="size-4!" />
        {allowed ? 'Allowed' : 'Blocked'}
      </dd>
    </div>
  )
}
const stamp = (ms: number) =>
  new Date(ms).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  })
function Report({
  result: r,
  check
}: {
  check: (url: string) => void
  result: Exclude<Result, { error: string }>
}) {
  const p = r.policy
  const [collection, setCollection] = useState(false)
  const [selected, setSelected] = useState('')
  const choices =
    p?.discovery?.feeds.filter(
      (f) => f.status === 'verified' && f.access === 'allowed' && f.url !== r.url
    ) ?? []
  const suggest =
    r.suggest && selected ? r.suggest + '&feed=' + encodeURIComponent(selected) : r.suggest
  return (
    <div className="mt-5 space-y-4 border-t border-(--line) pt-4">
      <div>
        <div className="text-sm font-semibold">Checked URL</div>
        <code>{r.url}</code>
        <div className="mt-4 rounded-xl bg-(--slate-3) p-4">
          <h3 className="font-semibold text-lg">
            {r.entry
              ? r.siteMatch
                ? 'Site already in the catalog'
                : r.feedMatch
                  ? 'Feed already in use'
                  : 'Already in the catalog'
              : 'No exact catalog match'}
          </h3>
          {r.entry ? (
            <div className="space-y-2 text-sm">
              <div>
                {r.siteMatch
                  ? 'This site is listed under a different URL. Access results below apply to the address you checked.'
                  : r.feedMatch
                    ? 'This feed supplies the following resource.'
                    : 'This address matches a listed resource.'}
              </div>
              <div className="font-semibold text-base">
                <a href={r.entry.path}>{r.entry.name} ↗</a>
              </div>
              <div>{r.entry.topic}</div>
              <div>
                Listed URL · <code>{r.entry.url}</code>
              </div>
              <div className="mt-3 border-t border-(--line) pt-3 font-semibold">
                {r.isIndex ? 'Article index' : 'RSS, Atom & JSON Feed'} ·{' '}
                {r.mapped === null
                  ? r.feedUrl
                    ? 'Configured'
                    : 'Status unavailable'
                  : r.mapped
                    ? 'Connected'
                    : 'No feed connected'}
              </div>
              {r.feedUrl && (
                <div>
                  <code>{r.feedUrl}</code>
                </div>
              )}
              {r.feedAccess && (
                <div className="font-semibold">
                  {r.feedAccess === 'allowed'
                    ? 'Feed access allowed by current rules.'
                    : r.feedAccess === 'blocked'
                      ? 'Feed access blocked. CSBuddyBot will skip the feed while this restriction applies.'
                      : 'Feed access unknown. We could not confirm the current feed rules.'}
                </div>
              )}
              {r.feedStatus && (
                <div>
                  {r.feedStatus.success ? (
                    <div>Last successful check · {stamp(r.feedStatus.success)}</div>
                  ) : (
                    <div>No successful check recorded yet.</div>
                  )}
                  {!!r.feedStatus.failures && (
                    <div>
                      Last attempt failed
                      {r.feedStatus.checked ? ' · ' + stamp(r.feedStatus.checked) : ''}. The worker
                      will retry.
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {[
                  [r.entry.url, 'Check listed page'],
                  [r.feedUrl, r.isIndex ? 'Check index' : 'Check feed'],
                  [new URL(r.entry.url).origin + '/', 'Check homepage']
                ].map(([url, label], i, items) =>
                  url && url !== r.url && items.findIndex((item) => item[0] === url) === i ? (
                    <button
                      key={url}
                      type="button"
                      className="rounded-lg px-3 py-2 cursor-pointer bg-(--mint-3) text-(--mint-11) font-semibold hover:bg-(--mint-4)"
                      onClick={() => check(url)}
                    >
                      {label}
                    </button>
                  ) : null
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm">We found no resource or connected feed for this address.</p>
          )}
        </div>
        {r.count > 0 && (
          <div className="mt-3 text-sm">
            <p className="font-semibold">
              {r.count} other {r.count === 1 ? 'resource' : 'resources'} on {r.host}
            </p>
            <ul>
              {r.related.map((row) => (
                <li key={row.path}>
                  <a href={row.path}>{row.name}</a>
                  <div className="text-sm">{row.url}</div>
                </li>
              ))}
            </ul>
            {r.count > r.related.length && (
              <a href={'/resources?q=' + encodeURIComponent(r.host)}>Search this host</a>
            )}
          </div>
        )}
      </div>
      {p?.discovery && <FeedResults result={p.discovery} check={check} />}
      <h3 className="font-semibold">Can CSBuddyBot access this URL?</h3>
      {p ? (
        <>
          <div className="text-sm">
            {p.rss && p.previews
              ? 'The rules allow feed discovery and previews here.'
              : p.rss
                ? 'The rules allow feed discovery here, but block previews.'
                : p.previews
                  ? 'Only page previews are allowed here.'
                  : 'Both feed discovery and previews are blocked here.'}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Access label="RSS, Atom & JSON Feed discovery" allowed={p.rss} />
            <Access label="Page previews" allowed={p.previews} />
          </dl>
          <div className="space-y-1 text-sm">
            <div>
              Rule applied ·{' '}
              <code>{p.match ?? 'No matching path rule. Access is allowed by default.'}</code>
            </div>
            {p.excluded && <div>CSBuddy excludes this address from feed discovery.</div>}
            {p.rssOptOut && <div>Publisher preference · CSBuddy-RSS: no</div>}
            {p.previewOptOut && <div>Publisher preference · CSBuddy-Previews: no</div>}
            <div>
              {p.synced ? 'Worker rules updated' : 'Rules checked'} · {stamp(p.checked)}
            </div>
            <div>Minimum delay · {p.delay / 1000} s between requests</div>
            {p.rss && <div>Excerpts · {p.links ? 'Links only' : 'Permitted by these rules'}</div>}
            <div>
              Rules expire by {stamp(p.expires)} ·{' '}
              <a href={new URL('/robots.txt', r.url).href} target="_blank" rel="noreferrer">
                View robots.txt
              </a>
            </div>
          </div>
          {p.total > 0 && (
            <div className="text-sm">
              <h4 className="font-semibold">Path rules for CSBuddyBot ({p.total})</h4>
              <pre className="my-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-lg bg-(--slate-3) p-3 break-all">
                <code>{p.paths.join('\n')}</code>
              </pre>
              {p.paths.length < p.total && (
                <p>Showing the first {p.paths.length} rules. All rules were evaluated.</p>
              )}
              <p>
                The longest matching path wins. Allow wins ties. Check another URL to test a
                different path.
              </p>
            </div>
          )}
          {suggest && (
            <div>
              <label className="mb-3 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 shrink-0"
                  checked={collection}
                  onChange={(event) => setCollection(event.target.checked)}
                />
                This URL lists an English collection or course with at least two independent
                materials that teach different computing skills.
              </label>
              <p className="mb-3 text-sm">
                For an individual article, lab or exercise, check the collection URL instead.
                Crawler access alone does not establish eligibility.
              </p>
              {collection && (
                <>
                  {choices.length > 0 && (
                    <label className="mb-3 block text-sm">
                      Feed to include in the suggestion
                      <select
                        className="mt-1 block w-full min-w-0 rounded-lg border border-(--line) bg-(--slate-2) p-2"
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        <option value="">Leave feed blank</option>
                        {choices.map((f) => (
                          <option key={f.url} value={f.url}>
                            {f.format} · {f.url}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <a
                    className="inline-flex! items-center gap-2 rounded-xl bg-(--mint-3) px-4 py-2 font-semibold hover:bg-(--mint-4)"
                    href={suggest}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Suggest this collection
                    <ArrowUpRight aria-hidden="true" className="size-4!" />
                  </a>
                  <p className="mt-2 text-sm">
                    Opens GitHub with the URL and any selected feed filled in. Review it before
                    submitting a public issue.
                  </p>
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <p>
          {r.busy
            ? 'Too many checks. Try again in a minute.'
            : 'Access unknown. We could not confirm the rules. Try again later.'}
        </p>
      )}
    </div>
  )
}
export function Checker() {
  const field = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<Result>()
  const [pending, setPending] = useState(false)
  return (
    <>
      <p>Is your resource listed? See what CSBuddyBot can access at this address.</p>
      <form
        method="post"
        className="mt-4 rounded-2xl border border-(--line) p-4 sm:p-5"
        onSubmit={async (e) => {
          e.preventDefault()
          const input = String(new FormData(e.currentTarget).get('address'))
          setResult(undefined)
          setPending(true)
          try {
            setResult(await inspect(input))
          } catch {
            setResult({ error: 'Check unavailable. Please try again.' })
          } finally {
            setPending(false)
          }
        }}
      >
        <label htmlFor="check-url" className="font-semibold">
          Public resource URL
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            ref={field}
            id="check-url"
            name="address"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            required
            maxLength={2048}
            readOnly={pending}
            onChange={() => setResult(undefined)}
            aria-describedby="check-help"
            placeholder="https://example.org/blog"
            className="min-w-0 flex-1 rounded-xl border border-(--line) bg-(--slate-2) px-3 py-2 text-inherit"
          />
          <button
            type="submit"
            disabled={pending}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--mint-3) px-4 py-2 font-semibold text-(--mint-11) hover:bg-(--mint-4) disabled:cursor-wait"
          >
            <Search aria-hidden="true" className="size-4!" />
            {pending ? 'Checking…' : 'Check URL'}
          </button>
        </div>
        <p id="check-help" className="mt-3 text-sm">
          Use public URLs only. We refresh robots.txt and look for RSS, Atom and JSON Feed links on
          the page, subscription pages and common paths on the same site. Checks can take about 20
          seconds. Results are reused for up to a minute. No feed is added automatically.
        </p>
        <div aria-live="polite" aria-busy={pending}>
          {result &&
            ('error' in result ? (
              <p role="alert" className="mt-3">
                {result.error}
              </p>
            ) : (
              <Report
                key={result.url}
                result={result}
                check={(url) => {
                  if (field.current) {
                    field.current.value = url
                    field.current.focus()
                    field.current.form?.requestSubmit()
                  }
                }}
              />
            ))}
        </div>
      </form>
    </>
  )
}
