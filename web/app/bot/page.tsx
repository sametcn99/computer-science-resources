import { Checker } from './checker'
import { Verify } from './verify'
import { Preferences } from './tools'
import { botKeys, botStats, metrics } from './status'
export const dynamic = 'force-dynamic'
import { crawlerName, crawlerUserAgent } from '../../../shared/crawler'
import { Contact, PolicyPage, policyMetadata } from '../editorial/policy'

export const metadata = policyMetadata('bot')

export default function Bot() {
  const totals = botStats()
  return (
    <PolicyPage
      name="bot"
      sections={[
        ['check', 'Check a URL', <Checker key="check" />],
        [
          'identity',
          'Recognize a request',
          <>
            <p>Look for this User-Agent in your server logs.</p>
            <p>
              <code>{crawlerUserAgent}</code>
            </p>
            <p>
              Anyone can copy a User-Agent. We sign GET requests using Ed25519 and
              <a href="https://www.rfc-editor.org/rfc/rfc9421.html"> HTTP Message Signatures</a>.
              See our <a href="/bot/keys.json">public signing keys</a> and
              <a href="/bot/status.json"> activity data</a>.
            </p>
          </>
        ],
        [
          'verify',
          'Verify a signature',
          <>
            <p>
              Use the original HTTPS URL and unmodified headers. The signature covers
              <code> @method</code>, <code>@target-uri</code> and <code>user-agent</code>. Each
              request has a unique nonce and a two-minute lifetime.
            </p>
            <Verify keys={botKeys()} />
            <p className="mt-4">
              This tool remembers repeated nonces only while the page is open. For automated
              verification, trust only the CSBuddy key endpoint, match the key ID, validate the
              signature and time window, then atomically reject reused nonces across your servers
              until expiry. Treat missing or invalid signatures as unverified.
            </p>
          </>
        ],
        [
          'commitments',
          'Our commitments to publishers',
          <div key="commitments">
            <p>
              We help readers discover your work and visit your site. We credit the original source
              and link readers directly to it. We use short excerpts and respect requests to
              correct, restrict or remove content.
            </p>
            <p>
              Our crawler identifies itself, checks your rules and limits downloads. We do not
              bypass sign-ins, paywalls or access restrictions. Please tell us if our visits affect
              your site.
            </p>
          </div>
        ],
        [
          'content',
          'What we fetch',
          <>
            <p>
              CSBuddyBot reads public catalog pages to find RSS &amp; Atom feeds. It also checks
              selected HTML indexes for headlines, links and dates. The reader shows article titles,
              links, dates, available bylines and up to 240 characters of feed text. We don’t fetch
              full articles to build reader pages.
            </p>
            <p>
              Separate requests collect catalog previews and site icons. See{' '}
              <a href="/publishers">publisher options</a> for how we credit and share your work.
            </p>
          </>
        ],
        [
          'schedule',
          'How often we check',
          <>
            <p>
              After a successful check, we normally schedule the next check of that feed in 10
              minutes to 24 hours, depending on how often it changes. Several feeds, discovery
              requests and preview updates can generate more visits to one site.
            </p>
            <p>
              We send <code>If-None-Match</code> and <code>If-Modified-Since</code> when the feed
              provides the corresponding validators. A <code>304 Not Modified</code> response saves
              a download. We wait longer after errors.
            </p>
          </>
        ],
        [
          'activity',
          'Crawler activity',
          <div key="activity">
            <p>
              Totals for today and the previous six UTC days across worker requests, including
              ranking checks. Categories can overlap. Blocked downloads never reached the server. No
              individual site or reader data is shown.
            </p>
            {totals ? (
              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Object.entries(metrics).map(([key, label]) => (
                  <div key={key} className="rounded-xl border border-(--line) p-4">
                    <dt className="text-sm">{label}</dt>
                    <dd className="text-2xl font-semibold tabular-nums text-(--mint-11)">
                      {totals[key as keyof typeof metrics].toLocaleString('en-US')}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>No activity has been recorded for this window.</p>
            )}
          </div>
        ],
        [
          'robots',
          'Set rules in robots.txt',
          <>
            <p>
              We check <code>/robots.txt</code> on each host before fetching a feed, page or icon,
              including redirect destinations. To stop all of these requests, add this group to the
              file on each host you control.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-(--slate-3) p-4">
              <code>{`User-agent: ${crawlerName}\nDisallow: /`}</code>
            </pre>
            <p className="mt-4">
              To block only one section, replace <code>/</code> with its path, such as{' '}
              <code>/private/</code>. We combine all groups for <code>{crawlerName}</code> and use{' '}
              <code>User-agent: *</code> only if there is no specific group. The longest matching
              rule wins. <code>Allow</code> wins ties.
            </p>
            <p>
              We make one request at a time per hostname, at least two seconds apart. We honor
              longer <code>Crawl-delay</code> values in seconds, share rate limits across tasks and
              respect <code>Retry-After</code>.
            </p>
            <p>
              We cache rules for up to one hour. If the file is missing (404 or 410) or empty, we
              proceed. If the server denies access, times out or returns a server error, we pause
              requests to that host and check again later. We still request <code>/robots.txt</code>{' '}
              to detect changes.
            </p>
          </>
        ],
        [
          'preferences',
          'Choose what CSBuddy can use',
          <div key="preferences">
            <p>
              Uncheck an option to opt out on this host. Copy the result into your own{' '}
              <code>/robots.txt</code>. Nothing changes until you publish the file. Keep existing
              path restrictions. If you add a dedicated group, copy any restrictions you still need
              from the wildcard group.
            </p>
            <Preferences />
            <p className="mt-4">
              The CSBuddy fields are specific to this crawler. Replace previous settings for our
              group to restore defaults. Apply them separately on each host. We learn about changes
              at the next rules check after the cache expires. Turning off downloads does not remove
              existing posts. Turning off excerpts hides them on the next publication after
              detection. Already delivered copies may remain.
            </p>
          </div>
        ],
        [
          'controls',
          'Limit or stop requests',
          <>
            <p>
              For an immediate block, configure your server or CDN to reject requests with a
              User-Agent starting with <code>CSBuddyBot/</code> on the paths you choose.
            </p>
            <p>
              To request a change privately, send us your publication and the affected public URLs.
              Tell us whether you want to stop feed checks, preview requests or both. You can opt
              out of RSS &amp; Atom and keep your catalog listing.
            </p>
            <p>
              <Contact />
            </p>
          </>
        ]
      ]}
    />
  )
}
