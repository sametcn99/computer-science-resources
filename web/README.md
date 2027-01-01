# CSBuddy web application

The Next.js app serves the resource archive, RSS reader and public APIs. It combines a compiled [editorial catalog](../data/README.md) with read-only access to the [worker](../worker/README.md) database.

[Collection metadata](app/seo.ts) uses the editorial search title across numbered pages. The [archive](app/archive.tsx) renders study steps and price comparisons on the first page. Run `bun run check:seo` against a local preview with the offline fixture to check those links and titles.

## Run locally

From the repository root, install dependencies and compile the catalog before starting Next.js.

```sh
bun install --frozen-lockfile
bun run build:catalog
bun run dev
```

Rebuild the catalog after editing resource data. Restart the development server to refresh the [precompressed downloads](scripts/build-downloads.ts) for Scalar and the full catalog. To test RSS without polling publishers, prepare the [offline fixture](../worker/tests/README.md) before starting the server.

[Resource details](app/resource/%5Bslug%5D/page.tsx) show the original contributor beside the domain. Only issue submissions load a GitHub avatar and link back to the issue. When `productRelated` is true, a short note below the summary identifies coverage of the publisher’s own products even when no posts are available. [Resource articles](app/resource-articles.tsx) show a brief note about the publisher’s products only when `productRelatedFeed` is true and the publisher has visible posts. The note disappears with the last expired post.

Grouped topics expose subtopic links in the archive, sidebar and resource details. Use the arrow beside a grouped topic to expand its links without leaving the current page. The category API lists counts and paths for each subtopic. See [agent access](../docs/agent-access.md) for scoped search.

## Publish documentation

The [guide catalog](app/docs/catalog.ts) discovers Markdown under [docs](../docs/) and sets summaries and navigation order. The [renderer](app/docs/render.ts) resolves links, creates scrollable tables and converts Mermaid diagrams to SVG. Follow the [guide checks](../docs/maintenance.md#keep-documentation-in-sync) before rebuilding.

[Scalar](app/api-reference/route.ts) loads the [OpenAPI document](app/openapi.json/route.ts). Change the matching path module and [contract checks](../scripts/check-public-api.ts) together. Run `bun run check:api` against the [local fixture](../docs/maintenance.md#local-verification).

[RSS details](app/rss/post/%5Bid%5D/page.tsx) use the worker’s study matches for related concepts, study links and time-limited search metadata. The [RSS sitemap](app/rss/sitemap.xml/route.ts) and [optional IndexNow proof](app/indexnow.txt/route.ts) are dynamic. See [verification and reporting](../docs/maintenance.md#rss-search-visibility).

The [proxy](proxy.ts) sets `private, no-store, no-transform` on the reader and article pages. This prevents [Cloudflare email rewriting](https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/) from changing publisher text before React hydrates. The [robots route](app/robots.txt/route.ts) sends `no-store` to keep sitemap discovery current.

## Traffic analytics

The [analytics dashboard](app/analytics/dashboard.tsx) separates publisher clicks reported by the browser from counted RSS redirects. **Publisher traffic quality** shows article views, button actions, credited and repeat opens, redirect sources and excluded traffic. The [summary](app/metrics/summary.ts) identifies earlier redirects by their stored labels so a deployment partway through an hour preserves both series.

The Coverage chart compares candidate HTML requests and full JavaScript loads. It shows in-app views separately. The [HTTP listener](app/metrics/responses.ts) records final status groups on Bun 1.5.0. The [event gate](app/metrics/gate.ts) and traffic rules classify rejections, automation and prefetches. The panel shows the start time of each diagnostic series and separates RSS redirect classifications. The visible panel refreshes every five seconds. Rates require 20 denominator events.

The [RSS counter](app/rss/metrics.ts) credits one public open per [article key](app/rss/open-keys.ts) for 30 minutes. The reader, homepage and detail page share the browser key. Verified Telegram and Discord redirects use a separate article cookie. See [counting rules](../docs/architecture.md#article-details-redirects-and-most-read).

[Navigation tracking](app/analytics.tsx) records one view after each route change. The [native counters](app/metrics/) and [public panel](app/analytics/) work independently of Umami. The sitemap includes the public panel at its canonical path, with a dedicated share image. The [summary endpoint](app/api/analytics/summary/route.ts) returns aggregate results for up to 90 UTC dates. The [OpenAPI definitions](app/openapi.json/analytics.ts) cover summary filters, anonymous event bodies, RSS delivery headers and retry responses. See [operations and verification](../docs/maintenance.md#native-analytics).

## Where to make changes

- [app/page.tsx](app/page.tsx) serves the home page separately from the archive. [download.ts](download.ts) handles conditional requests and gzip for the two build-time downloads.
- [app/archive.tsx](app/archive.tsx) renders the archive. Numbered pages and grouped search share [source boundaries](../shared/source-runs.ts) so collapsed stacks count once within the 96-resource limit. The [catalog page](app/catalog-page.tsx) supplies the static list and the [filtered route](app/filtered/%5B...path%5D/page.tsx) handles private and sorted requests. [app/rss/](app/rss/) contains the reader and its browser state. [Article details](app/rss/post/%5Bid%5D/page.tsx) show opens, saves and shares since publication and link to the credited catalog resource through View resource, following recorded URL moves. The publisher name still filters the feed. [RSS grid sizing](app/rss/grid-posts.ts) reserves the sponsor position without changing publication cursors. The [reader tools](app/rss/reader-tools.tsx) group display settings, secondary links and bulk confirmation. [Filter controls](app/rss/filter-controls.tsx) size the shortcut list to the available reader width and stage changes in Filters. The Sources list has a sticky alphabetical index that follows the current search. Selecting a grouped topic in the feed reveals its subtopic buttons above the posts. The reader groups subtopic filters and single-subtopic views under their parent. Platform filters such as DEV.to span subjects and appear alongside the parent topics. Its built-in views and Connections recipes come from [RSS settings](../data/rss/README.md). [Resource moves](../data/resource-moves.json) supply redirects and saved URL migrations.
- [Resource feeds](app/rss/resource-feeds.ts) resolve the same subscription URL for resource details and profile OPML export. Pins take priority. Discovered feeds require a successful latest check and a public URL. The [resource page](app/resource/[slug]/page.tsx) renders the original feed link separately from recent articles.
- [app/mark.tsx](app/mark.tsx) uses the site logo for CSBuddy announcements and publisher icons for external sources. Start uses the same brand sprite and same-origin icon cache as RSS. Keep private shortcuts and unmatched local records in local-only mode. For followed publishers missing from the current articles, Start matches the public publisher directory in the browser.
- [Shared banner sizing](app/feature-banner.ts) sets the minimum height, padding and corner radius for the Resources sponsor, Popular picks, My profile and the Most Opened lead story. Wrap these cards in an inline-size query container. The archive uses equal grid rows. Popular picks shows up to two lines of the title and fits the excerpt into the space above the metadata. The link retains the full resource name.
- [The sponsor page](app/sponsor/page.tsx) previews the shared [Resources spotlight](app/sponsor/resource-sponsor.tsx) and [RSS Feed card](app/rss/feed-sponsor.tsx). Check grid, list and compact layouts after editing them.
- The [header](app/library.tsx) links directly to the [agent guide](app/agents/page.tsx). The RSS reader keeps a separate [Ask AI dialog](app/agent-card.tsx) for private tool controls. The guide and the public search skill share [connection examples](app/agents/connections.ts). Update the setup, request and expected result together when an interface changes.
- [Browser tools](app/webmcp/) register public reads and page-specific actions through one adapter. [Client instrumentation](instrumentation-client.ts) announces pending registration. The [agent guide](../docs/agent-access.md#page-tools-and-previews) covers compact results, profile reviews, temporary RSS filters and private tool controls.
- [app/api/](app/api/) contains API handlers. The API index, public search skill and `/llms.txt` share the [new submission policy](app/shared.ts). The bot checker asks for collection confirmation before prefilling a suggestion. See the [agent access guide](../docs/agent-access.md) for MCP, A2A and WebMCP.
- [scripts/build-catalog.ts](scripts/build-catalog.ts) builds the catalog and search index. [run-next.sh](run-next.sh) resolves storage paths and compiles [tailwind.css](tailwind.css).

Use `bun run build` for a validated production build and `bun run start` to serve it.

When the canonical origin is `https://csbuddy.dev`, the [footer](app/footer.tsx) links to [search preferences](../docs/reader.md#see-more-csbuddy-in-search) on Google, Brave Search and Kagi. These links work without client JavaScript on CSBuddy. The search engines handle availability and confirmation.

[Policy navigation](app/editorial/policy.tsx) links publishers, [CSBuddyBot](app/bot/page.tsx), copyright, privacy and terms from the footer. The reader credits feed authors and labels publisher excerpts. [URL inspection](app/bot/check.ts) matches catalog pages and connected feeds, then refreshes worker rules for the checked host and any unambiguous connected feed via the internal inspection network. [Feed results](app/bot/discovery.tsx) separate subscription pages, page access, individual feed permissions and XML or JSON verification. A suggestion can include a selected verified feed. [Bot tools](app/bot/tools.tsx) generate rules. [Signature verification](app/bot/verify.tsx) runs in the browser using the [public key set](app/bot/keys.json/route.ts). [Live activity](app/bot/activity.tsx) polls every 15 seconds while visible, supports pausing and respects reduced motion. [Crawler status](app/bot/status.json/route.ts) shares the verification method and aggregate totals. The source access snapshot counts distinct catalog URLs with unexpired rules for the mapped feed or discovery page. It excludes unknown policies, redirect hops and preview checks. Both endpoints are documented in [OpenAPI](app/openapi.json/feeds.ts). Run `bun run check:bot-ui` after building and `bun run check:api` against the test server. See [publisher controls](../docs/publisher-requests.md).

## Search and reading

[Launcher](app/discovery/launcher.tsx) owns Ctrl/⌘ K and the configurable random article shortcut. It loads [the palette](app/discovery/panel.tsx) on demand. The [local tool index](app/discovery/tool-search.ts) supplies [live suggestions](app/discovery/tool-results.tsx) in All and paged matches in Tools. Tool lookup never calls the public search endpoint. The public [search adapter](app/discovery/search.ts) reads the build catalog and the current RSS publication. [The local adapter](app/discovery/library.ts) keeps notes, follows, queue state and read history in the browser. See [the reader guide](../docs/reader.md) for operators.

[Start](app/start/page.tsx) uses a bounded [public response](app/discovery/brief.json/route.ts) and browser state. The [activity calendar](app/discovery/calendar.tsx) reads ungrouped counts by credited publisher. Both require worker schema 13 for live article data. Run `bun run check:discovery` and `bun run check:discovery-ui` with the [local fixture](../worker/tests/README.md#start-an-offline-reader-fixture).

### Licenses and notices

[The notices directory](app/notices/page.tsx) lists the project, Bun, artwork, fonts, tool engines and every version in the Bun dependency graph. The [reader](app/notices/%5Bid%5D/page.tsx) serves static HTML with the supplied texts. The former engine text URL redirects to `/notices`. Keep the [footer and policy definitions](app/editorial/policies.ts) and [tool link](app/tools/laboratory.tsx) aligned.

[The notices build](scripts/build-notices.ts) runs from the repository root before Next.js starts or builds, even with the toolbox disabled. It collects text files from locked package directories and reads the checked-in [platform declarations](notices/platform.json) for architecture-specific variants. It writes to `web/.search/notices`. License text comes from the project, installed packages and the pinned SPDX data. Source files are displayed as escaped text. Never render upstream HTML or Markdown as trusted markup.

When platform packages change, run `bun web/scripts/refresh-notices.ts` with registry access, review the version and integrity checks and commit the updated declarations. Keep the upstream Bun notice in `web/notices/` aligned with the package manager version. Check the fonts and sprite attribution after asset changes. Run `bun run build:site` and `bun run check:notices`. The check compares each rendered notice with its input and verifies the entire lockfile is covered.

### Start and local developer tools

The online [directory](app/tools/directory.tsx) supplies the success callback for all four workbench paths. New editors should call it only after producing a result. The offline shell omits the callback. The [metrics parser](app/metrics/input.ts) accepts only a registered tool ID alongside fixed delivery fields. Read the [internal usage query](app/metrics/tools.ts) and [operations notes](../docs/maintenance.md#tool-usage) before using the counts for recommendations.

The [tool directory](app/tools/directory.tsx) displays [animated keys](app/tools/tool-keys.tsx) beside search. The animation uses [Tailwind keyframes](tailwind.css) and respects reduced motion. Each tool page shows eight other tools from its category with registry descriptions. Matching ID prefixes come first, with shared worker entries breaking ties.

The [tool suggestion link](app/tools/suggest.tsx) opens the [GitHub issue form](../.github/ISSUE_TEMPLATE/tool.yml) from the toolbox and its Start widget. Keep category options in sync with the registry. Only public tool IDs and categories may supply context. Run `bun run check:forms` after changing the form or its links.

The [additional tools](app/tools/extra-registry.ts) and [their configuration](app/tools/extra-config.ts) share the main registry, routing, search, pins and offline Start. Keep the WebAssembly filter in the [directory](app/tools/directory.tsx) aligned with engine choices. The [tool tests](../scripts/tools.test.ts) run the standard examples and check conversion results. The [browser suite](../scripts/check-start.ts) runs every route and checks file transfers, cancellation and the offline cache.

[Advanced tools](app/tools/laboratory.tsx) use the dedicated [lab worker](kit/lab.ts). [The engine build](scripts/build-engines.ts) bundles each [entry](engines/) and fingerprints its local assets. List new binaries there and keep the default Start cache small. Use [workerURL](app/tools/worker-url.ts) when starting a tool worker. The [Start build](scripts/build-start.ts) writes the kit version before Next builds the client and pins file digests for offline installation. Run `bun run check:toolbox-offline` against a local production build after changing the installer or engine packages. The engine worker has its own CSP, with WebAssembly compilation enabled and scripts and connections restricted to this origin. Keep generated artifacts out of Git. Provide upstream license notices and check the selected binaries when changing versions. The Typst adapter maps fixed compiler helper functions to static callbacks. Keep dynamic JavaScript evaluation disabled. Check the browser suite with the deployment Bun version after parser or engine upgrades.

The [favicon editor](app/tools/favicon.tsx) shares its [artwork renderer](app/tools/favicon-art.ts) between live previews and exports. The [package planner](app/tools/favicon-package.ts) derives manifest entries, HTML and Next.js metadata from the current selection. The [icon engine](engines/favicon.js) encodes selected bitmaps and the ICO frames, then returns each file and a ZIP. Image uploads stay local and are re-encoded before embedding. Test the planner with `bun run check:discovery` and downloads and offline use with `bun run check:start-ui`.

[Mermaid tools](app/tools/mermaid.tsx) share an optional browser bundle. The [renderer](app/tools/mermaid-render.ts) checks its integrity and runs the DOM-dependent [engine](engines/mermaid.js) in a disposable sandbox. Keep the preview local. The [presentation dialog](app/tools/mermaid-presentation.tsx) reuses the rendered image for both the presentation tool and the iframe preview without storing the source or changing the URL. The [export adapter](app/tools/mermaid-embed.ts) encodes the optional Viewer link without fetching it. Exercise both the portable document and the offline engine with `bun run check:start-ui`.

The workbench sends selected files directly to disposable browser workers. Keep user inputs out of storage, URLs and telemetry. The image worker checks dimensions before decoding with ImageBitmap and renders one frame with OffscreenCanvas. The file worker reads bytes and produces text or downloadable data URLs. Use the bundled Prettier parsers for source formatting. Never execute pasted code, render untrusted HTML, resolve external XML entities or fetch links from input. Test both the demo and a real file when changing an export.

Home, Start and Tools share the [banner styles](app/feature-style.ts). Keep the [sky](app/start/sky.tsx) mounted and its bounds independent of Focus. The Start browser checks cover its position, pause control and reduced motion.

[Tool editors](app/tools/editors/panel.tsx) load category controls on demand. Keep input analysis local, pass settings through the existing worker contract and update [editor tests](../scripts/editors.test.ts) when adding an option. The [session hook](app/tools/editors/session.tsx) handles undo, settings, saved items and file reattachment. Review the [preference allowlist and project reader](app/tools/editors/storage.ts) before persisting a field. Include editor styles in [offline CSS](kit/offline.css).

[Dashboard](app/start/dashboard.tsx) renders the [registry](app/start/widget-registry.ts) and loads optional modules as they approach the viewport. Keep personal sorting in the browser and public aggregation in [trend data](app/discovery/trend-data.ts). Edit [tool definitions](app/tools/registry.ts), [input configuration](app/tools/config.ts) and [browser worker entries](kit/) together. A registry row sets the route ID, title, description, category, worker and optional aliases. A shared worker uses the exact route ID to select an operation. The build deduplicates worker names for the offline manifest. Keep examples and heavy formatters out of the command palette. Check both the direct URL and an offline example when changing a worker. `bun run build:site` creates the offline kit, worker and new-tab ZIP from source. Restart development after changing these generated assets. The optional Start worker and the profile worker retain separate caches. See [verification and rollback](../docs/maintenance.md#verify-and-roll-back-start). Run `bun run check:start-ui` with the same local fixture as discovery.

## Browser profile

The profile banner shares the [wave background](app/spotlight-wave.tsx) with Popular picks and the RSS sponsor card. The [desk illustration](app/profile/studio.tsx) uses CSS animations from [tailwind.css](tailwind.css) when motion is allowed. Its pause control affects only the current page and stores no preference.

The [profile](app/profile/page.tsx) shares the resource and RSS stores. Publisher follows, collections and reading preferences use browser storage. Public catalog and publisher data are loaded as needed. Following requests chronological slices of the public feed only while reading followed posts. [Collections](app/profile/collections.tsx) use saved references until catalog search or a shared link needs the directory. The [offline viewer](public/offline-library.html) reads saved data directly in the browser. The [service worker](public/library-worker.js) caches only that viewer and its script. The browser applies personal filters locally. See [My profile](../docs/reader.md#my-profile).

[Server-side resource labels](../shared/catalog-facets.ts) load the editorial metadata for search, cards, related resources and the library endpoint. Keep those tables out of client bundles. Older snapshots can still use the [text-based labels](../shared/resource-facets.ts).

[Catalog address changes](app/profile/moves.ts) apply on hydration and after checking an imported file’s original checksum. Keep both notes on collisions. Exercise these cases with `bun run check:profile` and `bun run check:profile-ui`.

[Full backups](app/profile/backup.ts) use JSON v5 with an ordered queue and v1–v4 readers. Downloads verify each complete version and omit publisher-restricted excerpts. [Restore](app/profile/restore.ts) validates the three browser stores and checks the restored state. Recovery of unreadable stores requires a complete v3, v4 or v5 file and stores the raw records locally before replacement. [Local versions](app/profile/versions.ts) keeps five recovery copies in IndexedDB. See [backup formats and recovery](../docs/reader.md#export-a-local-library).

Run `bun run check:profile` from the repository root. With a local server and an RSS snapshot containing recent articles, run `SITE_URL=http://127.0.0.1:3000 bun run check:profile-ui`. The test uses an isolated browser context.
