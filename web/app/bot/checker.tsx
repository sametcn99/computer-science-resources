'use client'
import { useState } from 'react'
import { Search, ArrowUpRight, CheckCircle2, CircleSlash } from 'lucide-react'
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
function Report({ result: r }: { result: Exclude<Result, { error: string }> }) {
  const p = r.policy
  return (
    <div className="mt-5 space-y-4 border-t border-(--line) pt-4">
      <div>
        <h3 className="font-semibold">
          {r.entry
            ? r.siteMatch
              ? 'Site already in the catalog'
              : r.feedMatch
                ? 'Feed already in use'
                : 'Already in the catalog'
            : 'No exact catalog match'}
        </h3>
        <code>{r.url}</code>
        {r.entry && (
          <p>
            <a href={r.entry.path}>{r.entry.name}</a>
            {r.siteMatch && (
              <>
                <br />
                Listed URL · <code>{r.entry.url}</code>
              </>
            )}
            {r.mapped !== null &&
              (r.mapped ? ' · RSS & Atom source connected' : ' · No feed connected')}
          </p>
        )}
        {r.count > 0 && (
          <div className="mt-3 text-sm">
            <p className="font-semibold">
              {r.count} other {r.count === 1 ? 'resource' : 'resources'} on {r.host}
            </p>
            <ul>
              {r.related.map((row) => (
                <li key={row.path}>
                  <a href={row.path}>{row.name}</a>
                </li>
              ))}
            </ul>
            {r.count > r.related.length && (
              <a href={'/resources?q=' + encodeURIComponent(r.host)}>Search this host</a>
            )}
          </div>
        )}
      </div>
      {p ? (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Access label="RSS & Atom discovery" allowed={p.rss} />
            <Access label="Page previews" allowed={p.previews} />
          </dl>
          <div className="space-y-1 text-sm">
            <div>
              Winning path rule · <code>{p.match ?? 'No matching restriction'}</code>
            </div>
            {p.excluded && <div>CSBuddy excludes this address from feed discovery.</div>}
            {p.rssOptOut && <div>Publisher preference · CSBuddy-RSS: no</div>}
            {p.previewOptOut && <div>Publisher preference · CSBuddy-Previews: no</div>}
            <div>Minimum delay · {p.delay / 1000} s between requests</div>
            {p.rss && <div>Excerpts · {p.links ? 'Links only' : 'Permitted by these rules'}</div>}
            <div>
              Rules valid until {new Date(p.expires).toLocaleTimeString()} ·{' '}
              <a href={'https://' + r.host + '/robots.txt'} target="_blank" rel="noreferrer">
                View robots.txt
              </a>
            </div>
          </div>
          {p.total > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">
                Path rules for CSBuddyBot ({p.total})
              </summary>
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
            </details>
          )}
          {r.suggest && (
            <div>
              <a
                className="inline-flex! items-center gap-2 rounded-xl bg-(--mint-3) px-4 py-2 font-semibold hover:bg-(--mint-4)"
                href={r.suggest}
                target="_blank"
                rel="noreferrer"
              >
                {r.siteMatch ? 'Suggest this separate page' : 'Suggest this resource'}{' '}
                <ArrowUpRight aria-hidden="true" className="size-4!" />
              </a>
              <p className="mt-2 text-sm">
                Opens GitHub with the URL filled in. Review it before submitting a public issue.
              </p>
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
          Use public URLs only. We check the catalog and robots.txt, without downloading the page.
          Permission does not guarantee a working page or feed.
        </p>
        <div aria-live="polite" aria-busy={pending}>
          {result &&
            ('error' in result ? (
              <p role="alert" className="mt-3">
                {result.error}
              </p>
            ) : (
              <Report result={result} />
            ))}
        </div>
      </form>
    </>
  )
}
