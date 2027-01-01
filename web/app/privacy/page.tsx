import { Contact, PolicyPage, policyMetadata } from '../editorial/policy'
export const metadata = policyMetadata('privacy')
export default function Privacy() {
  return (
    <PolicyPage
      name="privacy"
      sections={[
        [
          'browser',
          'Reading and saved items',
          <p key="browser">
            Your reading queue, follows, collections, notes, personal links and comparisons stay in
            this browser. Following filters public pages of posts locally. Recently viewed keeps up
            to 50 resource pages. You can pause or clear it. The offline reader caches its interface
            and reads the queue and saved items from browser storage. Sharing a collection copies
            public resource identifiers into the URL fragment. With confirmation, it includes post
            titles and URLs. Personal links and notes stay out of shared links. Markdown includes
            link addresses. Browser history may retain shared links. Full library downloads are
            unencrypted and include your queue, personal notes, links, reading history and settings.
            Exports, manual saves and imports keep up to five recovery copies in this browser.
            Restoring an older version replaces your current library after confirmation. Recovery
            may store unreadable records as a private raw copy. Delete individual copies under
            Profile → Import &amp; export. Clearing site data removes local copies. Downloaded files
            remain on your device. Save any connection recovery files first. Public searches send
            search terms and filters to CSBuddy. The Library search and the saved-only filter run
            locally. Your visit times, follows and read list stay in this browser when filtering
            public results. Visiting an external link sends a request to that site and may include
            CSBuddy referral parameters.
          </p>
        ],
        [
          'discovery',
          'Reading suggestions and visits',
          <p key="discovery">
            To avoid repeating random picks, this browser remembers up to 50 suggested article
            links. Start compares the previous activity time with the start of your current visit
            after 30 minutes away. You can reset or disable this in Profile settings and hide
            personal items on Start. Visit times and suggestions stay out of backups. If you enable
            discovery action counts, CSBuddy counts Start visits, search, shortcut, tool, topic,
            trend and queue opens, saves on Start, layout changes and homepage URL copies. It also
            counts public result opens, random article opens and queue completions. These optional
            events exclude inputs, queries, item identifiers and visit times.
          </p>
        ],
        [
          'start',
          'Your start page and tools',
          <div key="start">
            <p>
              <a href="/start">Start</a> stores your layout, shortcuts, interests, pinned tools,
              saved lessons, papers and practice progress on this device. You can opt into recent
              links and topics, submitted searches and reading insights independently. Recent items
              share a limit of 30. Insights can include item addresses, topic identifiers and
              publisher names for up to 28 days of activity. Manage or clear these lists in
              Customize → Activity. Hiding personal items pauses this activity and hides personal
              results on Start. Anyone with access to the browser can show them again.
            </p>
            <p>
              Start exports are separate from library backups. Shortcuts can reveal private URLs.
              Activity, searches and tracking choices stay out of these files. Offline Start saves
              local code and original lessons on request. It reads saved links from your browser and
              leaves live feeds, publisher pages and trends online. Remove its files under Customize
              → Transfer. The optional new-tab extension remembers whether to open csbuddy.dev
              automatically. It does not copy your library or settings.
            </p>
            <p>
              <a href="/tools">Developer tools</a> process your input in this tab without sending it
              to CSBuddy. The browser remembers selected preferences locally. Named presets and
              projects are stored on this device only when you save them. Projects can include text,
              settings, file names and sizes. Source files are excluded unless you choose to include
              them. Clear or leave a tool to discard unsaved work. Use Presets &amp; projects to
              delete saved entries. Project exports are unencrypted. Anything you copy may remain in
              your device’s clipboard.
            </p>
            <p>
              To learn which tools are popular, we count the first successful result on each online
              tool page. This is separate from optional discovery counts for opening a tool. CSBuddy
              receives the public tool ID, event name, format version and a random delivery ID.
              Inputs, outputs, settings, filenames and errors stay out of these counts. We keep
              hourly totals for up to 90 days and delivery IDs for up to 24 hours. This setting is
              on by default. Turn off <strong>Share anonymous tool usage</strong> in{' '}
              <a href="/profile#settings">Profile settings</a> to opt out on this device. Do Not
              Track and Global Privacy Control also disable this measurement. Offline Start sends no
              usage events.
            </p>
          </div>
        ],
        [
          'url-check',
          'Checking a public URL',
          <p key="url-check">
            The <a href="/bot#check">URL checker</a> sends the address to CSBuddy for catalog and
            access checks. We may request robots.txt from the site and its feed hosts, then read
            permitted public pages and RSS, Atom or JSON Feed documents to discover and verify
            links. We cache search results for up to one minute and may retain host-level timing and
            rules. Use public addresses only. Opening the suggestion link shares the checked address
            and any selected feed URL with GitHub.
          </p>
        ],
        [
          'metrics',
          'Traffic and article activity',
          <>
            <p>
              Our servers and network providers process requests including IP addresses, paths and
              browser information to serve pages and manage abuse. When configured, an IP-based rate
              limit protects connection creation and recovery. Infrastructure logs have separate
              retention settings.
            </p>
            <p>
              We count article opens, detail views, saves and shares in hourly groups to show
              activity. The counter table records the article ID, time bucket, event, route and
              totals without IP addresses or account identifiers. Counts expire with the article
              within 30 days. Separate totals without article IDs may remain for up to 90 days.
            </p>
            <p>
              For public rankings and article totals, we count one website open per article in 30
              minutes in the same browser. We use a different random key for each article and
              window. The server expires the key within 30 minutes. Your browser keeps up to 256
              entries in local storage and removes expired entries on subsequent activity. Verified
              Telegram and Discord redirects use a separate 30-minute cookie restricted to the
              article’s redirect path. It contains only the value 1. These protections respect Do
              Not Track and Global Privacy Control. Separate browsers, blocked storage and cleared
              data can affect totals.
            </p>
            <p>
              Our <a href="/analytics">public analytics</a> show aggregate page views, referral
              groups, campaigns, device and country groups, scroll and visible time ranges,
              anonymous feature use and outbound clicks. We compare counts of browser document
              requests with recorded page loads. We group document response codes, rejected events
              and bot signatures. An unexpected referral path can flag a request for the aggregate
              automation estimate. We discard the path and leave the view eligible. We count browser
              actions on publisher links separately from RSS redirects. We use navigation headers to
              classify redirects and report automated and unverified requests separately. Our
              counters do not identify visitors or sessions. They exclude raw IP addresses, search
              text, private links and notes. We retain grouped counts for up to 90 days and random
              delivery IDs for up to 24 hours to prevent duplicate recording. The local browser
              tracker respects Do Not Track and Global Privacy Control.
            </p>
            <p>
              Umami and Cloudflare Web Analytics separately measure visits and device information,
              including on Profile and RSS pages. Umami can associate the public article path with a
              visit. These services have their own retention settings. Their reports do not supply
              the public dashboard.
            </p>
          </>
        ],
        [
          'publishers',
          'Public bylines',
          <p key="publishers">
            We process publisher names, author display names, links and feed excerpts for discovery
            and attribution. For resources suggested on GitHub, the catalog records the issue
            number, public username and available display name. The detail page loads the
            contributor’s avatar from GitHub without sending the referring page URL. The RSS window
            is 30 days. Catalog entries can remain longer. Use{' '}
            <a href="/copyright">copyright and removal</a> for corrections or exclusions.
          </p>
        ],
        [
          'hosted',
          'Hosted Connections',
          <>
            <p>
              Hosted stores filters, schedules, delivery history and encrypted destination
              credentials. The delivery service can decrypt credentials to contact your chosen
              provider. We use session cookies, access keys and optional passkey information to
              manage access. A personal feed URL grants access to its contents. Keep it private.
            </p>
            <p>
              Completed delivery history lasts up to seven days, subject to article expiry.
              Unverified connections expire after 24 hours. Healthy connections remain until
              deleted. Manually paused or recipient-stopped connections expire after 90 days. See
              the <a href="/docs/rss-connections#connection-lifecycle">lifecycle rules</a> for
              failure deadlines. Delete a Hosted connection in Connections to remove its settings,
              queue and history. Clearing your browser alone leaves it active.
            </p>
          </>
        ],
        [
          'private',
          'Private Connections and recipients',
          <p key="private">
            Private keeps settings and credentials on your device. Optional sync stores the latest
            encrypted snapshot on the relay. Follow the{' '}
            <a href="/docs/private-connections">Private guide</a> to erase it. Your providers,
            webhook recipients, email service and sites you visit may process data in other
            countries and apply their own retention policies.
          </p>
        ],
        [
          'contact',
          'Requests and questions',
          <>
            <p>
              CSBuddy is maintained by <a href="https://github.com/sametcn99">sametcn99</a>. Contact
              the maintainer about access, correction, deletion or objections. We use your email
              address, message and relevant links to review and answer requests, and may retain
              correspondence to document the outcome or resolve disputes. Do not send secrets.
            </p>
            <p>
              <Contact privacy />
            </p>
          </>
        ]
      ]}
    />
  )
}
