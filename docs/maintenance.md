# Maintaining CSBuddy

For a single resource, follow the [contribution guide](../CONTRIBUTING.md). This guide covers changes to the application, catalog structure and generated data. See the [architecture guide](architecture.md) for system boundaries, data ownership and request flows.

For a walkthrough of catalog and RSS decisions, see the [editorial workflow](editorial-workflow.md). It includes a [verification checklist](editorial-workflow.md#verify-and-review) and [recovery steps](editorial-workflow.md#recover-from-a-bad-change).

## From a topic file to a page

1. [The catalog reader](../data/catalog.ts) discovers flat topic files and grouped topics. A group combines the resources from its subtopic files in round-robin order. Its `index.json` holds display metadata. `bun run validate` checks the [schemas](../data/schemas), folder names, addition dates and summaries across topics.
2. [The site catalog](../shared/catalog.ts) builds collections in display order. Within each collection the first listing for a URL wins. One detail page collects all topic memberships for that exact URL.
3. Next.js prerenders collections at build time and generates cached resource pages on first request. The short description feeds cards and search. Detail metadata uses complete sentences from the summary when they fit, with the short description as a fallback. The longer summary appears in the detail body, its `LearningResource` structured data and [Markdown](agent-access.md). Search results omit the longer summaries.
4. Collection pages send the visible page and its total count. SQLite FTS5 handles resource search, price filters and sorting. Infinite scrolling requests visible pages and retains the initial and visible pages, evicting other pages when the cache exceeds 12. Detail pages show five search suggestions at most and load similar resources six at a time. Radix UI supplies controls and the dark palette. Zustand persists saved URLs and the chosen view in local storage.

### Reviewing video resources

Use the [contribution rules](../CONTRIBUTING.md#video-courses-playlists-and-channels) for every submission, including bulk imports. The complete learning material must be in English. Review the lesson list, spoken language and actual channel uploads. A course needs multiple videos. A channel must publish English educational content exclusively. For a mixed channel, evaluate its educational playlist independently.

Place video material in a topic whose filename begins with `video-` under the relevant category. For instance, `courses/video-courses` and `university/video-lectures` are separate import targets. Validation checks recognizable video URLs and topic placement offline. Only editorial review can confirm the number of lessons, teaching language and channel scope.

### Routes and SEO

| Example | Source |
| --- | --- |
| `/` | Home with feature links and the current resource count |
| `/resources`, `/resources/page/2` | All resources and subsequent pages |
| `/resources/interactive` | Category folder |
| `/resources/interactive/sql-practice` | Topic filename within the category |
| `/resources/interactive/sql-practice/free` | Topic filtered by price |
| `/resource/leetcode.com` | Detail page derived from the original URL |
| `/resources?saved=1` | All resources filtered by local bookmarks |

A plain HTTPS root URL uses the hostname as its slug. Other URLs include a digest to distinguish paths, queries and fragments. Renaming a resource keeps its detail path stable. Changing its original URL can invalidate saved links and the old detail path.

A category with a single topic uses the category as the canonical URL for the unfiltered topic listing. The [sitemap](../web/app/sitemap.ts) includes canonical, nonempty public collections and canonical detail pages. Verified replacements use [permanent redirects](../data/resource-moves.json). When every resource has the same price, the entire price series points to the corresponding unfiltered pages. Empty public price routes return 404. Empty searches and personal lists remain usable. The old `/saved` URL redirects to the local filter on the canonical home page. The site checks also cover legacy paths.

Page titles and descriptions, Open Graph tags, Twitter cards and structured data share the [SEO helpers](../web/app/seo.ts). Price filters and subsequent pages use examples from the current result set. The optional `searchTitle` on a category, topic or resource gives editors control over ambiguous names. On the first unfiltered topic page, the introduction appears above the results and in page metadata. A study guide has its own heading and keeps the collection title intact on every page. Price guides supply the first page description. Exercise pages show up to two following steps from the same guide. They prefer a matching price guide that includes the resource and fall back to a topic guide. When several prices are available, the first filtered page links to the alternatives with their counts. Numbered navigation can jump by 5, 10 or 50 pages. The Scalar API reference sets its language and social tags in its own route handler. Category pages interleave topics so their first results cover more than one subject.

The server-rendered [footer](../web/app/footer.tsx) links to every category. For categories with several topics it highlights the largest topic by resource count, up to five links. New categories and resource counts come from the catalog.

### Search release checklist

1. Save the published catalog fingerprint with `bun run seo:changes snapshot` before editing. Keep the same ignored `.performance/search` directory across the comparison. Run `bun run seo:changes` to review additions, changes and removals. This comparison is optional. The [worker maintains sitemap dates](#page-revision-history) independently.
2. Run `bun run validate`, build the site and run `bun run check:site` and `bun run check:seo`. The browser test compares the rendered cards with JSON-LD and checks navigation, old links, filters and Markdown negotiation. The full crawl reports the maximum shortest path to a detail page.
3. At the edge, forward the original Host and overwrite X-Forwarded-Proto with the public scheme. Route owned legacy hosts to the app or issue a single permanent redirect to the matching HTTPS path. Verify query preservation and check for loops. A Vercel project that no longer serves requests needs its domain reattached before any application redirect can run.
4. Keep shared HTML caching disabled unless the proxy correctly varies on Accept and the Next.js request headers. Next.js may replace the configured Vary header on HTML. Confirm both HTML and Markdown responses after changing CDN rules. Markdown must stay private to the request with no-store and noindex.
5. After release, verify the sitemap and representative URLs in Google Search Console and Bing Webmaster Tools. Compare 28-day non-brand clicks by landing page, device and country. In Umami check `resource_open` and `source_visit` by placement, topic and price. Compare organic sessions reaching a publisher with all organic entry sessions in the same group.
6. For an optional [IndexNow pilot](https://www.indexnow.org/documentation), publish the verification file at the site root and set `INDEXNOW_KEY` locally. Only after deployment, run `bun run seo:changes submit /resource/sqlbolt.com` with one to ten reviewed, changed paths. The script checks the key, sitemap and live revision or removal before submission. Record the response separately from actual indexing. Refresh the baseline only after verifying the release.

### Search diagnostics

Run `bun run seo:console` to prepare a twenty-URL sample under `.performance/search-console/`. It reads the public RSS landing page for an unexpired article. For the read-only [Search Console APIs](https://developers.google.com/webmaster-tools/v1/api_reference_index), store a valid Google OAuth access token with the `webmasters.readonly` scope in the project keyring under service `google-search-console`, account `csbuddy`, field `token`. Run `bun run seo:console --run` locally. Never publish the private exports. The script checks the domain or HTTPS property, the submitted sitemap, indexed URL records and three 28-day periods ending on the latest available finalized day, four weeks earlier and one year earlier. Compare returned rows by brand, subject, introduction date, device and country. Missing days and anonymized queries limit comparisons. Keep matched controls of similar age and search position.

Open the property to review indexing reasons, crawl statistics, manual actions and security issues. Compare the declared and selected canonical. Use Live Test for the last visible result and forward link. Track mobile and desktop field data at the 75th percentile for LCP, INP and CLS over 28 days. Local lab measurements can only diagnose regressions. Log releases, seasonality and core updates beside each comparison.

Numbered HTML must fit in 1,500,000 decoded bytes. This CI budget keeps the complete link graph inside both tested prefixes. Verify coverage from Home and keep the longest path to a resource at ten clicks or fewer. The thresholds are local engineering targets. The Cloudflare rule for HTTP requests on the apex and www hosts sends a 308 to the same HTTPS apex path and preserves the query. Keep unrelated subdomains outside this rule.

Queries with nonempty `q` and the global `saved=1` view return private, non-cacheable HTML with noindex and no canonical link. Sorting keeps the collection canonical. Check that history navigation updates the head and removes stale lists on filtered, flat, continuous and personalized views. Check `/rss?view=most-read` separately. Keep the RSS homepage in the main sitemap. Check temporary details separately in the [RSS sitemap](#rss-search-visibility). The machine endpoints for OpenAPI, discovery, agent text and v1 JSON use an HTTP noindex header. Leave robots access open so crawlers can see the header.

### RSS search visibility

The [RSS worker](../worker/rss/search-pages.ts) checks retained detail pages after applying publisher rules. It requires a valid public article ID, the original 30-day deadline, a normalized title of at least 12 characters and a shareable excerpt of at least 100 normalized characters with at least 12 distinct words. An excerpt that repeats the title alone does not qualify. The page also needs two matching catalog resources on distinct registered domains outside the article and source domains. The earliest qualifying event takes precedence for a shared article identity or normalized title. These are CSBuddy editorial thresholds. Search engines decide what to index.

The [RSS sitemap](../web/app/rss/sitemap.xml/route.ts) at `/rss/sitemap.xml` switches to a sitemap index above 10,000 URLs. Both sitemaps appear in `/robots.txt`. This route sends `no-store` to clients and CDNs. When upgrading from a cached version, [purge only the robots URL](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/) after deployment. Check the exact URL without a query string for both sitemap lines. Check an eligible detail for its own canonical, original publisher attribution, study links and [Google expiry directive](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag#unavailable-after). Other details keep `noindex, follow`. At publication plus 30 days, the URL leaves the sitemap and returns HTTP 410 even if the worker is late. A publisher removal can withdraw the page earlier. Search results can lag behind.

Use a consistent backup before migrating the worker to schema 13. Opening the worker database upgrades the discovery indexes and backfills both active cursor generations. Rebuild the web catalog alongside this change. Test with `bun run check:discovery` and `bun run check:discovery-ui` on an isolated fixture. Deploy the worker and app with the same catalog. An older worker database keeps details out of search and returns 503 for the RSS sitemap until migrated. For rollback, restore the matching backup with the previous worker. With [offline fixtures](#local-verification), run `bun run check:rss`, `bun run check:seo` and `bun run check:rss-ui`. Use `bun run seo:rss` against the selected worker directory to see aggregate decisions, concept counts, average catalog matches, near expirations and the next candidate batch without sending requests.

**Optional IndexNow delivery.** Use a dedicated public verification key of 8–128 ASCII letters, digits or hyphens as `RSS_INDEXNOW_KEY` on the app and worker. Never reuse credentials. Leave it empty to disable notifications. The web app serves the proof at `/indexnow.txt`. The continuous worker checks the proof on `https://csbuddy.dev` before sending up to 500 changed detail URLs per batch to [IndexNow](https://www.indexnow.org/documentation). The first run includes existing eligible pages. Later batches include revisions and previously acknowledged URLs that have left the selection. HTTP 200 or 202 records receipt, with validation potentially pending. Failed batches retry with increasing delays of up to one hour. The separate manual catalog submission tool still uses its own key.

**After release.** Submit `/rss/sitemap.xml` in Search Console and compare its coverage with the local decisions. Run `bun run seo:console --rss` to sample up to ten live URLs. Add `--run` for read-only URL inspections, sitemap status and three 28-day comparisons using the [project keyring](#search-diagnostics). The [RSS report](../scripts/rss-console.ts) filters for detail URLs and saves daily totals, clicks, impressions, CTR, impression-weighted position and up to 100 leading pages per period under `.performance/search-console/rss/`. Inspect the requested and Google-selected canonical for the sample. Review again after four weeks. Treat missing data as inconclusive and keep private exports local.

### Recommendations and popular picks

[Similar resources](../web/app/recommendations.ts) uses shared topics, categories, distinctive description terms, platform coverage and price. It returns alternatives from different hosts in pages of up to six, excluding the current host and same-name resources.

[Popular picks](../shared/popular.ts) combines [Tranco domain rankings](https://tranco-list.eu/) with catalog order and subject diversity. The carousel can show up to five distinct hosts on the first page of the archive, a category or a topic. Price filters keep the sponsorship preview visible and select popular picks from the chosen price tier. The carousel appears when the price tier has eligible picks. Shared hosts such as GitHub and YouTube are excluded. Unranked sites can fill remaining slots. The ranking measures domain popularity independently of archive clicks.

## Site previews and icons

The editable catalog lives in `data/resources`. Run `bun run worker` to populate the local SQLite database at `.storage/csbuddy.sqlite`. It stores optional page previews, Tranco ranks, hostname mappings and deduplicated WebP bytes. Set `CSBUDDY_STORAGE` to change the shared directory. Only use a trusted local cache. A fresh checkout serves the editorial catalog with bundled brand marks and initials. Without stored provider data, the first ranking follows editorial order. Later refreshes use any available signals.

[Site discovery](../worker/metadata/sites.ts) visits new URLs first, retries older entries after 30 days and keeps previous previews on network errors. It tries publisher icons and then a Google favicon lookup using only the public hostname. The app serves 64 × 64 WebP blobs directly from SQLite with content hashes as ETags. [Tranco refresh](../worker/metadata/ranks.ts) checks for a new list daily when the metadata step runs and replaces ranks only after reading a complete list.

Resource pages read the worker database during server rendering. The first visitor after the five-minute revalidation interval can see the previous version while the server refreshes it. Missing or redundant text leaves the disclosure out. The server does not fetch the publisher or call the preview API during rendering.

The compatibility route `/preview.json?slug=…` supports `If-None-Match` and bodyless 304 responses. A populated result advertises one hour in the browser and one day in shared caches, with an hour of stale reuse during refresh. A missing preview for a known slug returns `null` for five minutes. Keep the slug in the cache key if enabling CDN caching for this route. Unknown slugs return 404.

The web build and dev startup regenerate the compressed catalog text and Scalar browser bundle under `web/.search/`. Restart the dev server to refresh those downloads after catalog, site URL or dependency changes. Keep the full directory with the matching web build. Run `bun run check:api` to compare decoded bodies and verify gzip negotiation, ETags and HEAD requests.

The [Next.js configuration](../web/next.config.ts) fingerprints the logo and brand sprite with the first 16 hexadecimal digits of SHA-256. Only the current fingerprinted URLs advertise one year of immutable caching. Rebuild after editing the SVG files and restart the dev server to reload the fingerprints. Unversioned aliases revalidate after an hour. Generated initials at `/site-icon/{host}` have one-hour freshness and an ETag so a worker-provided WebP can replace them.

| Task | Command |
| --- | --- |
| Start RSS and metadata refresh in one process | `bun run worker` |
| Retry missing icons | `bun worker/metadata/sites.ts --missing` |
| Revisit all catalog URLs without the build deadline | `bun run refresh:sites` |
| Check preview parsing, destination restrictions and local icons | `bun run check:previews` |
| Refresh runtime Tranco rankings | `bun run refresh:ranks` |
| Refresh OpenPageScore | `bun run refresh:openpagescore` |
| Generate the catalog analytics report | `bun run report:catalog` followed by `bun run format` |
| Rebuild the catalog snapshot and SQLite search index | `bun run build:catalog` |
| Rebuild the web application and precompressed downloads | `bun run build:site` |

Manual refresh commands update the local database. Stop the background worker before running a manual refresh. Keep generated databases out of Git. Cache loss removes optional enrichment until a later refresh. Report dangerous destinations [privately](../SECURITY.md).

### Social sharing images

The [share card catalog](../web/app/social.ts) derives Open Graph and Twitter image URLs from the page path and displayed content. Every collection, filter, page number and resource has its own card. Editing the catalog updates affected URLs at build time. The saved page uses a generic preview to keep bookmarks private.

Next.js renders each 1200 × 630 PNG on its first request and caches the result. The [renderer](../web/app/og/render.tsx) uses bundled Inter fonts, local brand marks and optimized favicons. A category symbol covers missing icons. No external image service or per-resource graphics are required.

Run `bun run check:social` against the local production server to verify every page’s image tags, PNG dimensions and uniqueness. This requests every image, so the first run takes longer than a cached run.

## Review incoming issues

Use [$triage-csbuddy-issues](../.agents/skills/triage-csbuddy-issues/SKILL.md) to review open issues or specific numbers. It compares each thread with the current form and researches submitted links. It traces maintainer questions and subsequent replies, flags unresolved changes of scope and cites approval for each accepted URL. Each issue’s action list compares its type, labels and applicable issue fields with the verified request. It shows current and proposed values with reasons, flags inaccessible fields and states when no changes are needed. For new resources and replacement links, the report assesses promotion in the material and in the submission separately. It checks the publication and RSS posts separately for recurring coverage of the publisher’s own products and recommends `productRelated` and `productRelatedFeed` values when verified. It cites supporting and contrary evidence, flags uncertainty and explains the effect on the editorial recommendation. A review leaves the repository and GitHub unchanged.

After adding an issue submission, [recheck RSS before replying](../.agents/skills/triage-csbuddy-issues/SKILL.md#follow-up-after-an-addition). If no feed is found and discovery is enabled, explain in one sentence that new posts will appear automatically in [CSBuddy’s RSS reader](https://csbuddy.dev/rss) once the publisher adds a feed and CSBuddy detects it. For an existing feed, describe its verified status. Respect discovery restrictions. Immediately before an authorized reply, the skill uses GitHub CLI and `jq` to check the issue opener’s star status. It requests a star only when the full check confirms the user has not starred the repository.

## Discover new resources

Use the repository skill `$discover-resources` under `.agents/skills/discover-resources/` to search the web and review candidates before importing them. For example, ask “Find free SQL labs that teach transaction isolation without requiring an account.” The skill checks access, pricing and duplicates, then explains each numbered suggestion and its proposed topic. Reply with the numbers to add, select all or decline. Only approved entries go into the catalog.

Once the maintainer approves specific additions, both skills [publish the approved resources](../.agents/skills/triage-csbuddy-issues/SKILL.md#publish-approved-additions) by default unless the maintainer limits the scope. They commit and push one batch, track CI and the production deployment, verify each live listing, then reply to and close each fully resolved submission issue. Reviews and previews stay read-only.

## Import several resources

Set `addedBy` to `csbuddy` for editorial additions. For accepted issue submissions, follow the [credit fields](../CONTRIBUTING.md#required-fields). Every listing of a URL must carry identical credit.

Set `addedAt` in each entry. Use the current UTC timestamp from `date -u +%FT%TZ` for new resources. Preserve existing timestamps across topics and URL moves. Invalid dates, future timestamps and conflicting dates for one URL fail validation.

The initial backfill used the first Git commit containing each URL in the original `data/resources.json` or the split topic files, following known URL moves. Ongoing builds read the JSON directly. Runtime schema version 4 mirrors every active URL in `resource_dates(url, added_at)` as Unix milliseconds. The metadata worker synchronizes additions, corrections and removals at startup, including catalog-only URLs. Rebuild and restart the worker after catalog changes. Run `bun worker/main.ts --init` locally to synchronize the catalog without polling feeds.

Use [merge_resources.ts](../scripts/merge_resources.ts) for batches targeting existing topics. Prepare a temporary JSON object outside the catalog tree. Use `category/topic` for a single topic file and `category/topic/subtopic` for a grouped topic. For example, `articles-research/personal-blogs/systems` targets [systems.json](../data/resources/articles-research/topics/personal-blogs/systems.json). A group index cannot receive imports. To change an existing blog’s subject, [move the entry between files](editorial-workflow.md#classify-a-personal-blog) in the same edit. Repeating a URL across sibling files fails validation. Each value is an array of complete [resource objects](../CONTRIBUTING.md#required-fields).

```json
{
  "articles-research/personal-blogs/systems": [
    {
      "name": "Example Systems Journal",
      "url": "https://example.org/systems/",
      "addedAt": "2026-05-17T12:00:00Z",
      "addedBy": "csbuddy",
      "description": "Explore memory allocators and scheduler behavior through small experiments.",
      "summary": "Read a developer’s experiments with allocation strategies and thread scheduling. Compare memory traces and benchmark results to understand how workloads affect latency.",
      "price": "free"
    }
  ],
  "interactive/sql-practice": [
    {
      "name": "Example SQL Lab",
      "url": "https://example.org/sql",
      "addedAt": "2026-05-17T12:00:00Z",
      "addedBy": "csbuddy",
      "description": "Practice SQL joins with sample orders and customers.",
      "summary": "Work through a series of SQL joins using sample orders and customers. Each exercise shows the expected rows so beginners can check how missing values affect the result.",
      "price": "free"
    }
  ]
}
```

Replace the example data and run the following from the repository root. Preview the import with `--dry-run` before applying it. The importer checks each batch against the topic schema, skips URLs already in that topic (ignoring a trailing slash) and checks summaries across the entire catalog before writing any files. Review the resulting diff.

```sh
bun run merge:resources --dry-run additions.json
bun run merge:resources additions.json
bun run validate
git diff -- data/resources
```

## Keep documentation in sync

Use the repository skill `$sync-codebase-docs` under `.agents/skills/sync-codebase-docs/` to review the whole codebase or a specific feature. It traces current behavior, creates missing guides and updates existing instructions. Request an audit only to review findings before making edits.

Run `bun scripts/check-guides.ts` from the repository root to render the guides locally and check headings, diagram rendering and links between guides. Verify changed instructions against the implementation and inspect the affected pages under `/docs`.

1. For a new guide, add a short description to the [guide catalog](../web/app/docs/catalog.ts) and a link in the [README](../README.md#project-guides). The catalog order also controls previous and next links. The first H1 sets the title.
2. Run `bun run lint`, `bun run format:check` and `git diff --check`. The guide checker validates rendered guide fragments. Check repository file links and application routes separately.
3. Run `bun run build:site` and `bun run start`. From `/docs`, open the guide, follow a section link and reload it. Check narrow screens, keyboard navigation, scrollable tables and diagram controls. Run `bun run check:site` against that build.

## Run the project checks

Use the repository skill `$fix-accessibility` to research WCAG 2.2 AA barriers, reproduce them in the browser, fix confirmed issues and retest affected journeys. The scanner setup in `.agents/skills/fix-accessibility/SKILL.md` keeps axe-core under `.cache/a11y/`. Ask for a report only to review findings without edits. See the [accessibility guide](../ACCESSIBILITY.md) for expected interactions.

Use `bun run format` to apply the [Biome configuration](../biome.json). `bun run format:check` verifies formatting, and `bun run lint` runs Biome lint, TypeScript and Markdownlint.

After changing Bun, dependency versions or bundled assets, follow the [notices build instructions](../web/README.md#licenses-and-notices). Verify the rendered license texts and package coverage with `bun run check:notices` after the site build. The build uses local inputs. Only the explicit platform declaration refresh contacts the npm registry.

Use Bun `>=1.5.0 <2`. Stop any development server sharing the same build directory. Run the commands from the repository root so the launcher can resolve the shared data paths. Next.js builds under `web/.next` and the compiler writes under `web/.search`.

```sh
bun install --frozen-lockfile
bun run validate
bun run check:search
bun run build
bun run check:previews
bun run format:check
bun run lint
bun run start
```

In a second terminal, run these checks against the production server. For API and browser tests, use the [fixture sequence](#local-verification) and install Chromium first.

```sh
bun run check:site
bun run check:seo
bun run check:agents
```

The default test target is `http://127.0.0.1:3000`. To use another port, start with `bun run start -p 3217` and set `SITE_URL=http://127.0.0.1:3217` in the test terminal. The [site checks](../scripts/check-site.ts) cover canonical URLs, metadata, structured summaries, sitemap coverage, resource links and recommendations. The [agent checks](../scripts/check-agents.ts) cover discovery, Markdown, A2A, MCP and WebMCP tool requests. Run `bun run check:agents --browser` with Playwright Chromium installed to verify tool discovery and invocation in the browser.

To check publisher text and SVG caching, start a production server with the [offline fixture](performance.md#prepare-a-local-server). Run `bun run check:preview-ui` against that server with Chromium installed. The check expects the sample publisher rows and the production ISR headers.

For a local browser regression check, run `bun --bun x playwright install chromium` once, then `bun run check:scrolling` against the running server. It checks pagination without JavaScript, preference persistence, keyboard focus, history navigation, responsive layout and the number of cards in the DOM. Run `bun run check:result-windows` against the same server for stacked catalog pages, delayed page transitions and long RSS feeds in all three views.

[CI](../.github/workflows/ci.yml) runs the checks on GitHub. The separate [overlap workflow](../.github/workflows/open-pr-overlap.yml) warns about files or new resource URLs shared with other open pull requests. Review these warnings for conflicts.

CI checks formatting, lint, discovery and search before running `bun run build:site` without publisher requests. Local and production builds compile the catalog without contacting publishers. Use `bun run worker` for live RSS and site metadata. The sitemap check uses eight concurrent requests. Set `SITE_CHECK_CONCURRENCY=1` to run them serially when debugging.

### Verify and roll back Start

Run `bun run validate`, `bun run check:discovery`, `bun run check:profile` and `bun run check:analytics` before building. Use the [offline reader fixture](../worker/tests/README.md#start-an-offline-reader-fixture) on a local production server for `bun run check:discovery-ui`, `bun run check:start-ui`, `bun run check:profile-ui`, `bun run check:analytics-ui` and `bun run check:rss-ui`. Never run fixture writes against production. Check a returning library, restricted storage, a changed publication, mobile keyboard, cold offline navigation and cache removal. The web build produces the offline kit and `/csbuddy-start.zip`. Test the ZIP in clean profiles with [the reader instructions](reader.md#open-start-in-a-new-tab). Browser store submission is separate.

The web maintainer owns the shell, trends, transfer and caches. The catalog editor owns the [learning collection](../data/README.md#start-learning-collection). Before a rollout, record the last healthy web revision, compare the [Start timings](performance.md#measure-start) and check the [rolling deployment procedure](#production-rolling-deployments). Smoke-test `/start`, `/tools`, `/tools/json`, `/tools/qr`, `/tools/csv`, `/discovery/brief.json`, `/discovery/trends.json?window=24h`, `/start-worker.js` and the downloadable ZIP. Verify status, visible controls, site search and both consent settings. Compare equal seven-day windows of opt-in action totals when enough data exists. A copied URL cannot establish installation, and anonymous events cannot measure unique readers.

Rebuild with `NEXT_PUBLIC_CSBUDDY_DISABLED=workspace` to restore the classic layout. Disable `personalization`, `learning`, `trends`, `tools` or `offline-start` independently as needed. Turning off the workspace, Start or offline installation serves a retiring worker at the same URL. On update it clears only Start caches and unregisters itself. A disconnected device receives the change when it next updates online. Keep the worker URL available during retirement. Re-enable with an empty flag list and rebuild. Check an existing and a clean profile after each transition. Keep all browser records, the v5 reader and the current worker schema in place. If necessary, roll back the web revision. Set `new-tab` in the disabled list to withdraw the download on the next build. Existing installations remain under browser control.

## Performance benchmarks

Ask the repository skill `$benchmark-csbuddy` to measure the local system, reproduce edge cases and prioritize improvements. Run `bun run benchmark:system --smoke` for a short verification or `bun run benchmark:system` for the full workload. Both write a dark HTML report and evidence under a new `.performance/system-*` directory.

See [repeatable performance tests](performance.md) for same-tab navigation, REST, remote MCP, native WebMCP, agent workflows, payload comparisons and the ranked query experiment.

Run the benchmarks against `bun run build` and `bun run start`. Install the test browser once with `bun --bun x playwright install chromium`.

```sh
bun run benchmark --output /tmp/csbuddy-before.json
bun run benchmark --profile mobile --runs 5 --output /tmp/csbuddy-mobile.json
bun run benchmark --baseline /tmp/csbuddy-before.json --output /tmp/csbuddy-after.json
```

The benchmark opens each page in a fresh Chromium context. It measures the home page, the full archive, a category, a resource detail, RSS, search and suggestions, infinite scrolling and public data endpoints. The mobile profile uses a narrow viewport and 4× CPU throttling. The table reports medians, p95 values and percentage changes when given a baseline. The JSON output also contains the individual samples. Use the same machine, profile and production configuration for comparisons. Paint and layout-shift measurements cover initial loading. They are local measurements and do not represent field Core Web Vitals.

`SITE_URL` defaults to `http://127.0.0.1:3000`. Use `--runs` to set the sample count. With only three samples, p95 is the slowest observed run.

## Deployment

The root [compose.yaml](../compose.yaml) starts the complete stack, including RSS Connections. Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin before building. Run these commands from the repository root on a Docker host with a reverse proxy.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

| Service | Network and health check | Persistent data |
| --- | --- | --- |
| `app` | Proxy target on port 3000. Health checks run a catalog search. | Reads `storage` and writes aggregates to `outbound-data` and `metrics-data` |
| `worker` | Dedicated discovery network. Checks RSS publication and both loop heartbeats. | Writes `storage` |
| `discord` | Outbound Gateway and REST. Heartbeat check. | Reads `storage` and `outbound-data`, writes `discord-data` |
| `telegram` | Outbound Bot API and public ranking requests. Heartbeat check. | Reads `storage`, writes `telegram-data` |
| `webhooks` | Internal port 4318. Serves personal feeds and handles signed management requests. | Reads `storage`, `outbound-data` and `keys-engine`, writes `connections-config` |
| `connections-auth` | Internal port 4321. | `connections-auth` and read-only `keys-auth` |
| `connections-delivery` | Internal port 4320, provider egress. | `connections-credentials` and read-only `keys-delivery` |
| `vault-sync` | Internal port 4322. | `vaults` contains ciphertext, identities and leases |
| `connections-init` | Isolated one-shot provisioning or migration. | Initializes separate domain keys and databases |

### Verify a fresh start

1. Use `docker compose ps -a` to check that `connections-init` exited successfully. Auth, delivery and the matching engine wait for it. Inspect its logs before retrying a failed migration.
2. Check catalog search first, then worker readiness. The app can serve the catalog while the worker is still preparing the first nonempty publication.
3. Verify `/rss/meta.json` and a query on `/rss/search.json`. Check the [Connections service](#connections-monitoring) separately if the reader works but personal feeds fail.
4. For enabled publishers, verify Discord Gateway connectivity and the Telegram channel identity separately. Both containers can report healthy heartbeats while publishing is disabled.

### Upgrade Hosted storage

Preserve the Compose project name and volumes. Stop the old sender before cutover. Back up and verify the v2 database and key separately. The initializer stages v3 stores, checks record counts and integrity, then archives the old key in `keys-rollback/legacy` before unlinking its verified original. It leaves the old database in `connections`. Keep that volume offline. Old snapshots can include plaintext article data and the old key. Pending challenges must be requested again. Webhook recovery starts disabled. Never use `down -v` on persistent deployments.

### Discord publisher

Follow the [Discord setup guide](discord.md#self-hosting). Set the public application ID at build and runtime and keep the bot token in a runtime secret. One publisher owns the discord-data volume. Preserve it during redeployment. Check the Gateway connection with `bun run discord:check` and run the offline suite with `bun run check:discord`.

### Production rolling deployments

CSBuddy uses two Coolify resources on one host. Keep [compose.yaml](../compose.yaml) for local installs. Run `bun scripts/backend-compose.ts` after editing it and commit [compose.backend.yaml](../compose.backend.yaml) alongside it. CI checks the generated file for drift.

1. Use the existing Compose project and persistent volumes for the background stack. Set its file to `/compose.backend.yaml` without a public domain. The worker, auth, webhooks and vault join the external `csbuddy-web` Docker network. Keep one worker, one delivery engine and one publisher per channel. Never start a second backend on the same volumes.
2. Use a separate Dockerfile application with the `csbuddy-web` destination and both public hostnames. Keep port 3000 internal, generated container names, identical proxy labels, a 12-second rolling drain and no static address. Use `bun ready.js` as the command check. Set `CSBUDDY_REQUIRE_RSS=1` once the worker has published. Keep the existing catalog volume read-only at `/storage`, with writable metrics and outbound volumes at `/metrics` and `/outbound`. Verify actual Docker mount paths and modes. Keep publisher credentials out of web and disable production preview mounts.
3. Keep Traefik active checks on the internal web port 3001 at `/` every second with an 800 ms timeout. Apply identical labels to both HTTPS services. Never publish port 3001. The web launcher answers 410 for four seconds before signaling Next so the proxy can remove that instance from rotation. Docker checks readiness separately on 3000.
4. Match the web environment, CPU, memory, temporary directory and security options in [Compose](../compose.yaml). Before changing traffic, verify health, search, published RSS, service DNS and SQLite access on the candidate. Keep database migrations compatible with both web versions throughout overlap. Take a consistent backup before any schema changes.
5. Before pushing or deploying manually, start `node scripts/probe-deployment.mjs 1200 1` from a trusted workstation. Keep it running through the rollout and worker recovery. Extend monitoring for queued builds. Check the final summary, both deployment logs and the revision at `/health/ready`. The probe retains an anonymous Connections cookie only in memory. A sample cannot rule out every shorter interruption.
6. Check the [VPS monitor](../ops/probes/README.md) with `journalctl -u 'csbuddy-probe@*' --since '20 minutes ago'`. It probes HTTPS through Traefik when containers change. Cloudflare can challenge datacenter requests, so verify the public edge separately from the workstation.
7. If the candidate fails readiness, keep serving the previous healthy web container. For a regression after cutover redeploy the last verified compatible web revision with the same storage and routing. Verify the public probes before resuming releases. Roll the backend back separately if needed, checking schema compatibility first. Avoid concurrent schema writers.

The web image uses a one-second DNS cache and checks private service availability before forwarding Connections, private feeds and vault requests. Requests to a restarting service can wait up to twelve seconds. Concurrent callers share the same health check. The web process never retries a submitted write. Persistent failures still surface as service errors.

### Coolify setup

For a single-resource installation without rolling web replacements, follow these steps.

1. Point the public hostname at the VPS. Add an IPv6 record only if the VPS serves public IPv6.
2. Use the **Docker Compose** build pack with **Base Directory** set to `/` and **Docker Compose Location** set to `/compose.yaml`.
3. Under **Domains**, assign the public hostname to the `app` service only, for example `https://csbuddy.dev:3000`. Keep `worker` and `webhooks` private. Compose sets `WEBHOOK_SERVICE` to `http://webhooks:4318` on the app. Set `CSBUDDY_CLIENT_IP_HEADER` only if the trusted proxy overwrites that header with a single client IP.
4. Keep a single worker and a single webhook service on the same host as the app. Deploy and verify the home page, `/rss`, the **Connections** drawer, `/rss/meta.json` and `/sitemap.xml`. After verifying the new site, configure permanent, path-preserving redirects on the old Vercel deployment if still active.

[Coolify Docker Compose documentation](https://coolify.io/docs/applications/builds/docker-compose) · [Automatic deployments](https://coolify.io/docs/applications/deployments/automatic-deployments)

The worker runs RSS ingestion, metadata refresh and catalog ranking concurrently. The readiness check tracks the RSS and metadata loops. It owns `/storage/csbuddy.sqlite` in WAL mode. Keep SQLite side files together with each database. The app image holds the compiled catalog. The worker image holds the source inventory.

All containers run as the unprivileged Bun user with read-only root filesystems, dropped Linux capabilities, no privilege escalation and memory and PID limits. The app and worker also have CPU limits, bounded logs and a 64 MiB temporary filesystem. The app uses an in-memory ISR cache. Check network attachments when the platform adds proxy networks. Do not attach other projects or the Docker socket. Keep the app behind the HTTPS proxy.

The worker pins public IPv4 addresses for HTTPS requests and validates each permitted redirect. Ranking downloads reject redirects, enforce a 64 MiB ceiling and keep the last valid list on failure. Feed parsing limits resolved URLs to 4,096 characters and rejects batches above 2,048 entries. Run `bun audit`, `bun run check:rss` and `bun run check:previews` after dependency changes.

- The first boot creates the runtime schema. Keep the `storage` volume attached when redeploying. On restart, the worker reconciles the catalog with persisted sources and preserves discovered feed URLs, posts, validators and retry schedules.
- New URLs and missing icons enter the queue immediately. Refresh successful previews after 30 days, icons after 60 days and Tranco daily. Failed icon lookups retry after 1, 2, 4 and then 7 days. Preview and ranking failures use increasing delays. The worker processes up to `METADATA_CONCURRENCY` hosts at a time (default 6, range 1–16) for 30 seconds, then sleeps for 30 seconds to five minutes depending on the next deadline.
- Open `/stats` for queue counts, icon coverage and batch timings. The dashboard refreshes every 30 seconds. `/worker.json` serves aggregate counters, the runtime schema version and worker readiness. The last 1,440 active batches per loop are retained locally in `job_runs`. A missing icon counts as a failed attempt even if the page preview succeeded.

Docker uses up to two Next.js prerender workers by default, each rendering up to four pages concurrently. On hosts with one or two available CPUs it uses one worker. Set `CSBUDDY_BUILD_WORKERS` to change the upper limit. BuildKit reuses Bun downloads and Turbopack's compilation cache on the same builder.

To turn off individual [discovery features](architecture.md#advanced-search-and-discovery) during a rollback, set `NEXT_PUBLIC_CSBUDDY_DISABLED` in the Compose build environment, then rebuild the app. For example, `stories,calendar` disables both views. Leave it empty to enable all features. A restart alone keeps the previous selection. Keep the schema 13 worker and v5 backup reader in place when switching off interface features.

The default public origin is `https://csbuddy.dev`. To use a different domain, set `NEXT_PUBLIC_SITE_URL` before building. Compose passes it to the app build and to the worker, publishers, authentication gateway and matching engine at runtime. Rebuild the app and recreate the affected services together. This sets canonical links, social images, the sitemap, agent endpoints and shared URLs. `SITE_URL` only selects the server used by verification scripts.

CSBuddy loads its configured Umami script by default. Set `UMAMI_SCRIPT_URL` and `UMAMI_WEBSITE_ID` at build time to use a different Umami site. Set either value to an empty string to disable Umami. For production builds at `https://csbuddy.dev`, the content security policy allows the exact Cloudflare Web Analytics beacon path and its versioned subpaths. Cloudflare injects the script at the edge and collects measurements through the same origin.

### Official Telegram publisher

Follow the [Telegram setup and recovery guide](telegram.md). Keep one publisher and its private volume on the worker host. Use the offline `bun run check:telegram` suite for development.

### Connections monitoring

Read the aggregate snapshot from inside the webhook container. Keep port 4318 private. The public Connections proxy cannot read this endpoint.

```sh
docker compose exec -T webhooks bun -e 'console.log(await (await fetch("http://127.0.0.1:4318/internal/metrics")).json())'
```

The snapshot includes active connections, pending verifications, automatic pauses, queue depth, oldest queued age in milliseconds, database page bytes and webhook process resident memory. The worker reports its resident bytes with its RSS heartbeat when available. Inspect the heartbeat for stale readings.

The current UTC hour and 23 preceding buckets cover queued HTTP attempts, automatic retries, errors, success and error fractions and mean duration in milliseconds, overall and by provider. Rates are null without attempts. Verification, draft previews and locally rejected oversized payloads are excluded. Counts survive service restarts and contain no connection IDs, payloads, tokens or destination URLs. Investigate growing queue age alongside provider errors and automatic pauses.

### Connections browser checks

Install Playwright Chromium and build the catalog. From the repository root start a dedicated demo with `CONNECTIONS_FIXTURE=1 WEBHOOK_STORAGE="$(mktemp -d)" bun run dev:connections`. In another terminal run `bun run check:connections:ui`. The test uses ports 3010 and 4319, sends only to the local receiver and deletes its own test connections. It covers recipe search, draft verification, unsaved changes, activation, private backups, sharing and device access. Stop the demo when finished. A separate test store avoids spending the verification limit on your normal development database.

### Provider acceptance tests

Run `bun run check:connections` for isolated fixtures. For a live acceptance test, use operator-owned test channels and workflows with downstream actions disabled. Supply `CSBUDDY_TEST_TARGETS` through a private environment. It is a JSON map keyed by exact provider name with a full HTTPS `url`, optional `headers` object and Telegram `chatId`. For example, the following structure uses placeholders.

```json
{
  "Discord": { "url": "https://example.invalid/test-webhook" },
  "Telegram": { "url": "https://api.telegram.org/botTOKEN/sendMessage", "chatId": "CHAT_ID" }
}
```

With explicit authorization, run `CSBUDDY_ALLOW_LIVE_TESTS=1 bun run check:connections:live Discord Telegram`. Only name configured test providers. The command sends one synthetic article per selected destination and reports HTTP acceptance. Inspect the receiving apps for layout and workflow results. It never reads saved connections. Keep credentials out of Git, shell history and CI logs.

### Deployment checks and recovery

- Run `bun run check:compose` with Docker Compose v2 or newer. It builds the Compose targets in an isolated project, checks cold startup and the first RSS publication, verifies private feeds across a webhook restart and tests reads across a worker restart. It also verifies a simulated Telegram delivery, the Discord invite and an empty Discord subscription store. The [test override](../scripts/smoke/compose.yaml) isolates publisher traffic and leaves the Discord token empty. Cleanup removes only that temporary project, including its volumes. GitHub Actions runs this alongside Quality.
- Use `/health/live` to check the web process and `/health/ready` for a compiled catalog search. With `CSBUDDY_REQUIRE_RSS=1` readiness also requires a readable RSS publication. A worker restart can leave that snapshot available. Monitor `/worker.json` separately. Expect HTTP 200, the expected `schemaVersion` and a positive `posts` count. HTTP 503 means the store is unavailable, the publication is empty or a loop has no heartbeat within the last 15 minutes. The worker clears each loop's previous heartbeat at startup. Status responses can lag by ten seconds. A stopped worker can still have recent heartbeats.
- Preserve `outbound-data` for Most Read history. Stop each bot before copying its private volume. Losing `discord-data` removes subscriptions, and losing `telegram-data` discards queue progress and message references. Restart each publisher against a verified worker store.
- Stop the writers for a consistent backup of auth, configuration, credentials and vaults. Preserve SQLite side files. Back up `keys-auth`, `keys-engine`, `keys-delivery` and `keys-rollback` in separate protected storage. Recover the matching generation before startup. A host-wide snapshot containing databases and keys grants access to Hosted secrets.
- An interrupted migration with partial files requires inspection and a restore from a consistent snapshot. For a v2 rollback stop all senders, restore the archived legacy key to the old volume as `key` with mode 0600, verify the snapshot and use the matching old images. Reconcile any changes accepted after cutover before reopening traffic.
- For offline key rotation, back up the matching database and key first. Run `bun security/rewrap.ts DOMAIN DATABASE OLD_FILE NEW_FILE` with domain `auth`, `config` or `credential` and separate 32-byte binary key files outside storage. Replace that domain's mounted key with the verified new file before restarting. This rewraps data keys. If the old keys and data leaked, rotate provider credentials as well.
- The worker alone migrates `csbuddy.sqlite`. Unversioned volumes start at zero. Append SQL to the ordered migrations in `worker/runtime.ts` and keep released migrations unchanged. SQLite applies pending steps and `PRAGMA user_version` in one immediate transaction. Newer schemas are rejected. Test both empty and populated volumes with `bun run check:rss` and retain a regression case for each upgrade.
- Before deploying a schema change, use SQLite's online backup API to save a consistent copy outside the volume. Verify `PRAGMA integrity_check` returns `ok` and `PRAGMA foreign_key_check` returns no rows. Keep a separate off-host copy for host failure. After deploy, check all service health states, RSS search and the latest publication. Coolify's push webhook and GitHub Actions can run concurrently.
- On migration failure, inspect worker logs and the version before touching storage. A failed transaction rolls back. If a rollback requires an incompatible older schema, stop the stack with `docker compose stop`, preserve the current database and WAL sidecars together, and restore a verified backup into an empty storage directory with the worker's ownership. Start the matching images and repeat the checks. Never replace a live SQLite file or delete the production volume.

Run `bun run check:experience` against the unranked RSS fixture to test card returns, mobile detail actions, local backup merge, search recovery and undo. Run `bun run check:indexed-pages` with the target `CSBUDDY_STORAGE` to compare every grouped root page with SQL. For the production search file set `NODE_ENV=production CSBUDDY_CATALOG_DIR=web/.search` on this command.

Set `CSBUDDY_ORDER_INDEX=0` at runtime to bypass the root page cache. Set `CSBUDDY_RSS_SEED=0` to fetch the first full grouped window in the browser. Default numbered pages retain editorial order, even when a live publication exists. Check `Server-Timing` on the collection endpoint and use a new process to measure a cold order.

## Search and pagination

`bun run build:site` runs the [catalog compiler](../web/scripts/build-catalog.ts) before Next.js. It serializes the ordered catalog, shared entries, aliases, initial popular picks and page map into `web/.search/catalog.zst` and creates `web/.search/resources.sqlite` for FTS5. The compiler checks the decompressed catalog against the source. Docker builds, CI and runtime services use Bun 1.5.0, including the web HTTP diagnostics. The Compose smoke test checks the compiled catalog and response counters together. Rebuild both artifacts together after changes. The production app reads these files without scanning resource JSON. Development reads editable files and uses an in-memory search index. Static collection pages include up to 24 groups and 96 resource links, pagination and JSON-LD for crawlers and browsers without JavaScript.

- `/collection-search.json?collection=/&q=python&price=free&sort=1&page=2` returns up to 24 rows, the matching count and the effective page. Collection paths scope the search to a category, topic or price. Sort values 0, 1 and 2 select relevance or catalog order, name ascending and name descending.
- The catalog indexes names, categories, topics, search titles, descriptions, summaries and URLs. It boosts exact links and names, then ranks by weighted BM25. Language names such as C++ and C# retain punctuation. Search terms are quoted before FTS evaluation.
- `/rss/search.json?q=python&sort=new` matches titles, publishers, topics and summaries. Send the returned `version` and `next` as `version` and `after` on the next request. A null cursor ends the list. An expired version returns 409 and the reader restarts against the new publication. Use `sort=old` for oldest first. Repeat `topic` and `source` for multiple selections, and send an ISO UTC `since` value for the date cutoff.
- Saved resources, unread filtering and bulk read actions can request the matching public IDs and URLs with `mode=keys`. The browser intersects them with local state and requests up to 24 public IDs per batch. Saved RSS articles are filtered locally so older saved content remains accessible after it leaves the feed.
- `/related.json?slug=leetcode.com&page=2` returns the next six similar resources. The full RSS export remains available at `/rss/posts.json`.

After `bun run build:catalog`, run `bun run benchmark:catalog` to compare source and compiled imports across 15 fresh Bun processes per mode. Run `bun run check:pagination` against a production preview with a fixed snapshot to verify ordering, counts, filters, invalid parameters and cursor traversal. The benchmark records transferred data for two RSS pages and for catalog search followed by deep scrolling. These counters cover the relevant data requests and exclude HTML and scripts.

## OpenAPI and Scalar

Use the repository skill `$sync-api-reference` in `.agents/skills/sync-api-reference/` when adding or auditing public operations. Edit the [OpenAPI source](../web/app/openapi.json/route.ts) and its path modules. The [Scalar page](../web/app/api-reference/route.ts) reads the generated document directly. Keep service-only health, metrics and demo inbox routes outside the public specification.

Run `SITE_URL=http://127.0.0.1:3010 bun run check:api` against the local Connections demo or use the default port 3000 with a fixture server. This includes `bun run check:api-reference`, which compares route methods with the specification and opens the Scalar navigation in Playwright Chromium. When changing catch-all routing, update the expansion logic in [the reference check](../scripts/check-api-reference.ts) alongside the handler. Run `bun run check:connections` for the isolated webhook and personal feed contracts.

## Check Connections WebMCP

With `bun run dev:connections` running on port 3010 and Playwright Chromium installed, run `bun run check:connections:webmcp`. This exercises the native browser registry, sample payloads, local filtering, permission prompts and editor handoff. The test intercepts management requests in a fresh browser context. Run `bun run check:connections:ui` separately for the local receiver and real service. Use `SITE_URL=http://127.0.0.1:3010 bun run check:agents --browser` to verify public tool compatibility.

## RSS reader

For missing updates, source mismatches, filtering problems or duplicate articles, start with the [RSS quality forms and editorial review](rss-quality.md). Compare public examples before changing a rule. Check the source again after a successful refresh and record whether useful articles were preserved.

On the first run with schema version 5, the RSS worker records the full active inventory in `resource_history` without announcing it. This includes `--init`. Deploy this baseline before adding resources you want announced. Preserve the storage volume. Replacing it starts a fresh baseline. Rebuild and restart the worker and web app together with the same `NEXT_PUBLIC_SITE_URL`.

On subsequent starts, new URLs with an `addedAt` after the initial import and within the 30-day retention window generate one **New resource** post each. The [publisher mark](../web/app/mark.tsx) uses the site logo for the configured site origin, including collapsed groups of announcements. Keep the original date when restoring an old entry. Editing an existing date updates `resource_dates` and the seven-day **NEW** badge without creating another announcement. Inspect `SELECT count(*), count(announced_at) FROM resource_history` for all seen and announced URLs.

Use the repository skill `$audit-live-rss` to review the live public reader for spam, advertising, off-topic posts and source mismatches. Run `bun scripts/audit-live-rss.ts` to capture the public export in a new directory under `.cache/`. The skill reviews candidates and unflagged posts, traces publishers to the catalog and reports evidence without changing feeds.

The worker image contains a compiled site inventory and a separate copy of [RSS settings](../data/rss/README.md). Run `bun run validate` to check the seven JSON files against [their schemas](../data/schemas/rss/) and catalog references. A running worker reads the five ingestion files between polling batches. Mount the directory read-only to edit them live in Docker, or redeploy the updated image. Rebuild the web app for reader views and Connections recipes. All categories participate. Rebuild and restart the worker after editing the catalog. On startup it reconciles the existing `csbuddy.sqlite` volume, schedules new pinned feeds immediately and preserves unchanged refresh schedules. Changing a pin replaces the previous mapping. When a previously discovered feed becomes an explicit pin at the same address, the worker drops its old nonempty cache and validators once to apply section filters before publication. Removing one queues automatic discovery again. The worker stores discovered mappings in SQLite. To verify a publisher after refresh, filter `/rss/search.json` by the publisher URL in the current feed, for example [OpenAI News](https://csbuddy.dev/rss/search.json?source=https%3A%2F%2Fopenai.com%2Fnews%2F). Until the first successful batch, the reader shows an empty state and checks every 15 seconds for a publication.

Schema version 10 adds `crawler_daily`, `crawler_wait`, `crawler_rules` and `crawler_links`. Start one worker per volume. The worker migrates its SQLite database on startup. Back up the database before deployment. For a downgrade restore the prior snapshot as older workers reject newer schema versions. The app returns unavailable totals on pre-10 volumes.

Schema 11 adds `crawler_public_key`. Compose mounts the private `bot-keys` volume at `/bot-keys` in the worker alone. Its first crawl generates an Ed25519 key there. Only the public coordinates and thumbprint are written to the shared database. Protect the volume separately and never put it in public storage or a build context. Missing keys are created with exclusive access and mode 0600. An invalid or overly permissive key fails startup. Local runs without `CSBUDDY_BOT_KEY_DIR` use a temporary key for the process lifetime. Do not run a second worker against the same storage.

For rotation, stop the worker, provision a fresh private volume, restart and confirm the new key ID at `/bot/keys.json`. Remove the retired key from trust. Cached verifiers should refresh on unknown key IDs with bounded retries. In-flight signatures from the previous key may fail during rotation. An empty key set means no identity can be confirmed. See [publisher verification](publisher-requests.md#verify-csbuddybot-requests).

Compose connects the app to the worker on the internal `inspection` network. Set `CRAWLER_INSPECTOR` on the app to the internal worker origin and `CRAWLER_INSPECTOR_PORT` on the watching worker. Keep this port unpublished. Without this service the URL checker can still report catalog matches but shows access as unknown. Verify both outcomes with `bun run check:bot-ui` after a site build.

Use `bun run audit:crawler` for an offline JSON inventory. It joins current catalog settings to local source mappings and applies unexpired rules to pinned feeds, saved feeds or discovery URLs in that order. Results group unique targets by hostname. Unknown means no fresh local policy. The inventory does not predict redirects, later probes or icons. Keep per-host output local. After a site build, `bun run check:bot-ui` starts a loopback-only server on port 34379 using temporary counters and an ephemeral signing key.

Schema version 9 introduces `rss_policy` and `rss_removals`. Upgrade the worker, app and delivery services together. Drain legacy webhook jobs before enabling restrictions. Legacy rendered bodies lack article references and are cancelled when applying a restrictive policy. The default preserves excerpts. See [publisher requests](publisher-requests.md) for dry runs, checks and removal scope.

Schema version 8 stores each feed’s parser settings digest in `rss_parser_rules`. Changes clear affected ETags and Last-Modified values, preserve retry delays and queue fresh parsing. A change to publisher attribution alone republishes from the feed cache. Back up the volume before upgrading. An older worker rejects newer schema versions.

Schema version 3 adds `rss_discovery` for preview hints, unsuccessful searches and error counts. The migration queues previously unmatched sources once. Preview jobs can promote a newly advertised feed to the front of the queue. RSS jobs validate candidates and reuse known feeds. The latest `/worker.json` response includes `rss.metrics.discovery`, `mapped`, `discoveryErrors` and `backlog` for the last batch. The top-level `sources` counts cover the full catalog.

Each batch checks up to 100 due feeds (at most eight per hostname) and up to two discovery candidates per concurrency slot, capped at 32 candidates. Set `RSS_REFRESH_CONCURRENCY` from 1 to 48 (default 8). The worker selects one discovery page per hostname and processes same-host jobs sequentially. It waits five seconds with a backlog and 60 seconds otherwise. Each discovery has a 12-second budget and probes at most six feed URLs. A single-host homepage can lead to one linked publication archive. HTTPS requests validate public addresses on each redirect and limit feeds to 3 MiB. Publication frequency and age set the next interval between 10 minutes and one day. Conditional requests reuse ETag and Last-Modified. Failures retain up to 20 previously fetched entries within the 30-day window, back off from 15 minutes to one day and respect longer Retry-After values. The worker ignores undated articles and applies retention by publication date at startup and as entries expire, even if every publisher returns unchanged. Expired entries are removed from feeds, publication versions, search and the export. Saved article copies in the browser remain available. A search without a usable feed retries after six hours, then one day, three days and weekly thereafter. Temporary discovery errors retry starting at 15 minutes. A rate limit delays discovery for other pages on the same hostname. Automatic mappings become eligible for rediscovery after six consecutive refresh failures when their discovery date is due. Pinned feeds use the same retry policy and keep their configured endpoint.

See the [reader guide](reader.md) for a walkthrough of filters, saved views and backup limits.

The RSS toolbar uses the reader’s available width so opening the sidebar keeps related controls together. At 640 CSS pixels and above, the first row holds tabs and feed actions, and the second holds reading and display controls. Below that width, feed actions and display controls each get their own row. Below 480 pixels, enabling Connections gives the four feed actions a two-column layout. Topic and applied filter buttons scroll horizontally within the reader when space runs out.

The worker commits the FTS5 index, positions, source filters, manifest and compressed export in one transaction. The last two versions share unchanged articles and FTS rows. The previous version remains available for in-flight requests. The app mounts the volume read-only. The initial grid and matching article JSON-LD are rendered on request. The reader uses `/rss/search.json` for subsequent pages and keeps saved articles, read state and named views in `cs-resources-rss`. Topic chips apply immediately and the filter panel applies its draft in one step. The Views panel opens recommended combinations and lets users save or delete local views. In **Filters**, selecting a Personal Blogs subject replaces the parent filter. Multiple subjects match any selected subject. Selecting the parent replaces its children and includes the entire group. **Views → Personal Blogs** opens one subject for the last 30 days. These filters follow the catalog classification of the publisher, independent of the article title. Infinite scroll is off by default and persisted in the same store when enabled. An intersection observer advances the existing cursor when the Load more button approaches the viewport. Without observer support, the button still loads the next batch. The web app serves the worker’s precompressed publication at `/rss/posts.json` with gzip and ETag support. Static catalog pages fetch the sidebar count and active publisher URLs together from `/rss/meta.json?resources=1` with a 60-second browser cache. Resource cards use those URLs to open the reader with one source selected. For followable resources without recent posts the RSS icon opens feed details on the resource page. Single-source results show individual posts without changing the saved stacking preference.

### Local verification

```sh
bun run check:rss
export CSBUDDY_STORAGE="$(mktemp -d)"
bun worker/tests/rss-fixture.ts
bun run build:site
bun run start
```

Run these checks in a second terminal. The server uses the temporary worker store. A fixture without active worker loops can serve articles while `/worker.json` returns 503.

```sh
export SITE_URL=http://127.0.0.1:3000
bun run check:site
bun run check:api
bun run check:rss-ui
bun run check:experience
```

For a short performance sample run `bun run benchmark --runs 5`. The test fixture uses 100 generated articles and requires an empty directory. Unset `CSBUDDY_STORAGE` before running the live worker. Run `bun run worker` for continuous updates or `bun run refresh:rss` for one RSS batch. The default local directory is `.storage`. Run `bun worker/main.ts --init` to reconcile both queues without contacting publishers. Run `bun run benchmark:runtime` with a stationary dataset for 20 warm-ups and 300 timed requests per case, excluding HTTP transport.

[Hacker News](https://news.ycombinator.com/) uses its official front-page feed and [HNRSS](https://hnrss.github.io/) for New, Ask HN, Show HN and Jobs. Comments and Past remain in the resource catalog only. Posts can include a structured `discussion` with the Hacker News item ID and optional points and comment count, or a `tag` for a Google Research topic or journal issue contents. Journal submission notices are kept out of the paper list. The reader keeps those fields out of the summary.

Check [publisher attribution settings](../data/rss/publishers.json) before diagnosing a missing course feed. For example, DevOps Daily posts use `https://devops-daily.com/` as their source. A source filter saved for its SQL simulator will no longer select the general posts. RWTH and Waterloo use computer science collections. Utrecht uses an OpenSearch title query. Research Square, Game Developer and Pew use scoped title, path or category rules. These selections can miss relevant interdisciplinary work. A valid feed can also have no recent entries, as with eBay Innovation Stories and Waterloo during verification.

When reviewing a change, compare exports by source URL and article URL after 24 hours and again after seven days. Check new arrivals, preserved technical examples and publication dates separately. A change in the total alone can reflect normal expiration or the per-feed limit.

### Operations

Use `docker compose logs worker` to check discovery, failures, unchanged responses and publication times. A heartbeat older than 15 minutes fails the worker health check. A healthy worker can have an old publication date when no posts changed. For a snapshot of the worker store, stop the worker, copy the entire `storage` volume including SQLite side files, then restart the worker. This snapshot excludes article counters, bot subscriptions and Connections data. Before restoring, stop the stack and follow [deployment checks and recovery](#deployment-checks-and-recovery). Replacing the worker volume loses feed and announcement history.

### Updating RSS Connections integrations

Use the repository skill `$update-rss-integrations` in `.agents/skills/update-rss-integrations/` for provider compatibility reviews. For example, ask “Use $update-rss-integrations to compare all RSS destinations with their current official documentation, implement supported changes and test locally.” Name a provider to narrow the review or request an audit only to get findings without edits. Keep the [RSS Connections guide](rss-connections.md) aligned with verified behavior.

## Page revision history

The metadata worker reconciles the complete inventory at startup, including `bun worker/main.ts --init`. Schema 7 adds `resource_exercises` and `page_revisions`. Removing an exercise or its resource clears the corresponding exercise row. The worker compares the canonical page fingerprints in one transaction. A new or changed path gets a timestamp, unchanged paths retain their date and deleted paths disappear. Changing an exercise or GitHub contributor credit affects the resource detail fingerprint. `addedAt`, ranking refreshes, styles and deployment times do not reset these dates. Sitemap dates use Europe/Istanbul.

A new database records an undated baseline. The Docker worker build attempts to recover the last published dates from a pinned GitHub revision, verifies its SHA-256 digest and keeps only exact content matches. Offline builds can proceed with unknown dates. A missing database, an older schema or a fingerprint mismatch causes the web app to omit the affected `lastmod` values.

For the initial migration, run `bun run seo:backfill` from a full Git checkout with `tar` installed and `CSBUDDY_STORAGE` pointing at the intended worker storage. The command uses the final pre-migration catalog at `c570017` and the last catalog revision of each earlier Istanbul day. It compares editorial content with the current fingerprint function. These dates describe catalog edits, not verified deployment times. Only matching hashes with unknown dates are eligible. Rerunning the command preserves existing dates. Regular deployments need no Git history.

## Resource listing order

The full catalog starts with the URLs in [editorial-priority.json](../data/catalog-settings/editorial-priority.json), then follows contributor order. Use each active URL once at most. Run `bun run validate` after moving, pausing or removing a priority entry. Category and topic pages have their own ordering.

The worker combines editorial priority, Tranco and OpenPageScore and publishes the active ordering in `csbuddy.sqlite`. The metadata loop refreshes Tranco daily. The ranking loop refreshes OpenPageScore weekly and whenever the editorial catalog changes, retries a failed refresh after an hour, and checks for changed inputs every five minutes. It uses the last valid data on a failed refresh. When no worker publication is available, the archive serves editorial order. The Popularity view pins the worker version for pagination and scrolling. Ranking updates can take effect without rebuilding the site. [Tranco](https://tranco-list.eu/) · [OpenPageScore](https://openpagescore.com/methodology)

Run `bun run refresh:ranks` and `bun run refresh:openpagescore` with the same `CSBUDDY_STORAGE` to populate `tranco`, `ranks` and `catalog_authority`. Run `bun run report:catalog` and `bun run format` to regenerate the report. The report marks coverage unavailable when either dataset is missing. The analytics workflow uses its own temporary SQLite database and commits only the Markdown report.

Check the direct URL as well as Next and Previous. With **Stack by source** enabled, each numbered page stops at 24 visible cards or 96 resources. Count direct list children, including collapsed stacks. Opening a stack reveals its members in place and leaves the next page unchanged. A host can continue on the next numbered page. Check that the forward link identifies the host and that pageCount matches the final page. The last page can be shorter. The total count includes every resource in each stack. Compare the ordered links across adjacent pages with the flat list to check for gaps or duplicates.

The RSS reader also counts consecutive publisher groups when loading more. Cursors point to the last article of a complete group. Saved and unread selections apply the same grouping after filtering. In the All tab, the sponsor occupies one card slot after the first three items. With more results available, the grid displays 23 articles or groups plus the sponsor, then 47 plus the sponsor after one load. The last fetched group stays in memory until the next load. The cursor advances over every fetched article. The final load displays all remaining groups.

## Native analytics

The app owns `CSBUDDY_ANALYTICS_DB` in the writable `metrics-data` volume. Local runs use `analytics.sqlite` under the storage directory. Keep the database and its WAL together. Exclude temporary analytics data from long-lived backups. Clean expired rows before serving restored data. No identifier links visits. A delivery UUID lives for at most one day to prevent duplicate increments. Expiry runs at startup and every minute. Daily and hourly reports cover at most 90 UTC dates. Article rows follow publisher withdrawal and article expiry within 30 days. A separate aggregate in the same RSS transaction contains no article ID.

- Check [the public dashboard](https://csbuddy.dev/analytics) and its [Coverage breakdown](https://csbuddy.dev/analytics?tab=coverage) against `GET /api/analytics/summary`. A repeated delivery counts once. Separate views of the same page count again. An RSS detail contributes one view. The browser reports each original article button press as a publisher click. The accompanying GET contributes only to redirect diagnostics. Public article totals credit the first website action per article and browser for 30 minutes. The `rss_activity` rows in `metric_hourly` record credited and repeat website actions separately. Historical hourly counts remain intact. Live views span five minute buckets. One selected day uses hourly bars. Dates before collection started are unavailable.
- Compare **Publisher clicks** with **Publisher redirects** for the same UTC hours. **Publisher traffic quality** splits RSS actions, website and social open credits, repeats, link sources and filtered traffic. An increase in redirects alone does not demonstrate reader growth. Check delivery failures and automation before drawing conclusions.
- The app records the start of button measurement in `metric_publisher_start` on initialization. The summary exposes `publisherSince` in milliseconds. Earlier click totals include catalog and RSS list actions only. Earlier redirects remain in `publisherRedirects` and its `legacyRedirects` subset. The legacy detail label includes unknown sources. Do not add the subset twice or infer historical button presses. Click comparisons require full coverage in both periods.
- Open **Coverage** above the chart to compare HTML document navigations at the origin with full JavaScript page loads. The HTML series requires a browser agent, an HTML Accept header and document navigation metadata. SPA transitions still count as views. Neither series identifies people. Differences can reflect caching, missing browser headers, redirects or script blocking. Coverage starts at `qualitySince`. Do not infer zero activity before it.
- Detailed categories begin at `detailsSince`. Each rejected POST has one primary reason. The number bearing crawler signatures overlaps those reasons. The filtered group includes valid events dropped by the automation or privacy rules. Older records have no reason field. Do not backfill them from an estimated ratio.
- Document candidates include a subset with a full same-host referrer path. This can indicate automation under the current referrer policy. It never vetoes a view. Discard the referrer, request headers and agent after classification. Keep only fixed hourly counts. The web server listens for document response completion on Bun 1.5.0. Earlier Bun versions can run the app but lack these status counts. Edge cache hits, failures before the app and interrupted connections can escape observation. A successful HTTP response does not demonstrate JavaScript execution.
- To check a release from a desktop with Chrome, run `bun run check:analytics-live --record-traffic`. The script records six desktop views, including two in-app transitions, follows one publisher link, then visits three pages in mobile emulation with URL.parse and randomUUID disabled. It checks public counter increases after refresh. These are real measurements. Keep this command out of scheduled CI. Run away from UTC midnight to keep the date range constant.
- The visible dashboard refreshes every five seconds. The summary cache lasts up to four seconds. Hourly data rolls up to daily figures. The panel hides rates below 20 denominator events. The RSS rate uses only detail links and article views measured under the new rules. Existing historical counts remain intact.
- Delivery counts attempts reaching the two POST endpoints across page views and feature actions. Inspect accepted, duplicate, filtered, rejected, rate-limited and failed attempts separately. The RSS redirect breakdown distinguishes counted, automatic, unverified and failed requests. These are fixed counters without request details. A write failure can be missing during a prolonged outage. Rejected attempts and origin counters are batched for one second and may be lost on restart.
- Traffic dimensions use separate totals. Public audience, request, engagement and feature groups require five events. Server request classes cover the catalog, RSS reader and detail pages, profile, analytics, editorial pages, versioned APIs, MCP and WebMCP. They exclude edge cache hits and can lose the last buffered interval on restart. These requests never increment page views. Untrusted clients and filtering can still skew counts.
- Run `bun run check:analytics` and `bun run check:analytics-ui` with the local fixture. The browser check intercepts Umami. Use the default build settings for this test. Verify CSP and inspect redacted measurement payloads after release. Never log submitted bodies or full referring URLs.
- Run `bun run compare:analytics` from the trusted operator workstation for seven completed UTC days. It reads project-specific Umami and Cloudflare credentials from the desktop keyring. Use site read access for Umami and zone read plus account analytics read for Cloudflare. Missing or partial days stay blank. The command flags differences over 30% of the higher count when either reaches 100. Review sampling and coverage before drawing conclusions.
- Native collection, comparison and reporting use separate paths. Observe hourly application logs for write errors, stopped delivery with 30 or more HTML navigations, excessive duplicates and coverage drops against seven days. Review the daily UTC totals and compare identical dates and hosts with Umami and Cloudflare Web Analytics. Exclude partial periods and note sampling. Never add different providers' counts.
- The app creates `recent_opens` in the existing outbound database at startup. No worker migration is needed. Test on an isolated fixture with `bun run check:rss`, `bun run check:analytics-ui` and `bun run check:rss-ui`. To temporarily restore counting every eligible action, set `CSBUDDY_OPEN_COOLDOWN=0` on the app and redeploy. Restore the default `1` to re-enable the window. Keep the volume and historical totals.
- Set `CSBUDDY_DASHBOARD=0` to stop public reporting independently while continuing to count. Set `CSBUDDY_METRICS=0` at runtime for an emergency stop. The summary will return 503. Redeploy the previous image to roll back, preserving both volumes. Disable Umami separately with empty build settings. Existing Cloudflare injection remains managed at the edge.

### Tool usage

The online toolbox sends one `tool_used` receipt after the first successful result per page load. Failures, cancellations, further runs and live redraws add no counts. Loading the page again starts a fresh opportunity to count. Offline Start has no sender. The browser checks **Share anonymous tool usage** in [Profile settings](https://csbuddy.dev/profile#settings), enabled by default. Do Not Track and Global Privacy Control take precedence. The existing opt-in `start_tool_opened` event is separate and has no tool ID.

The [collector](../web/app/api/metrics/route.ts) accepts a registered tool ID, version, event name and random delivery ID. It reuses the 24-hour retry protection, automation filters and 90-day hourly retention. Inspect `metric_hourly` with `metric='tool_used'` in the web analytics database. The label is the tool ID. No schema change or worker restart is needed. The public summary excludes this metric. Avoid rolling back to an older summary reader that publishes arbitrary groups while these rows exist.

For future recommendations, [toolUsage](../web/app/metrics/tools.ts) takes the web database handle and 7, 30 or 90 days. It returns active tool IDs and usage totals in descending order with ties sorted by ID. Each window includes the current partial UTC hour. Compare equivalent periods after data accumulates. Counts measure successful page uses. Repeated visits, blocks and automation can affect the result. They cannot measure unique users.

Run `bun run check:analytics` for validation, deduplication, retention, window boundaries and public isolation. Use `bun run check:start-ui` on the loopback fixture for the four editor paths, repeat runs, offline behavior and the opt-out. A 204 response also covers filtered requests, so check storage separately.

## Catalog analytics

The [Catalog analytics workflow](../.github/workflows/catalog-analytics.yml) regenerates [the report](catalog-analytics.md) after changes on `main` to `data/`, the generator, selected shared catalog modules or the workflow itself. It also accepts manual runs from GitHub Actions. The report breaks grouped topics down by subtopic. The parent already includes each child URL, so these rows do not add topic memberships. The job summary shows headline counts and links to the full report. A changed report becomes a documentation commit on `main` using the workflow's repository token. The workflow commits only the report and adds `[skip cd]` so Coolify skips that push. Keep application and catalog changes in separate, unmarked commits so they still deploy. Each run reads the latest branch and retries against a fresh checkout if a concurrent push arrives first. Run `bun run report:catalog` followed by `bun run format` to reproduce the document locally.

## Sponsorship

The [sponsor page](https://csbuddy.dev/sponsor#placements) previews the [Resources spotlight](../web/app/sponsor/resource-sponsor.tsx) and the [RSS Feed card](../web/app/rss/feed-sponsor.tsx) in grid, list and compact views. Edit those shared components to keep the examples aligned with the archive and reader. Live cards link to their section on the sponsor page. Examples lead to the placement request and its email link. Check both directions after changing the page.

Keep placements relevant to computer science and clearly labeled. Workshops, tools, study groups and scholarships are all possible uses. Support helps cover hosting and maintenance. Catalog inclusion and ranking stay independent. Public GitHub Sponsors receive a separate footer credit.

The [GitHub Sponsors workflow](../.github/workflows/github-sponsors.yml) queries active public sponsorships daily and accepts manual runs. It updates [the footer snapshot](../web/app/sponsor/github-sponsors.json) only when the public roster changes. Individuals and organizations are displayed separately. The workflow uses its GitHub token by default. Set the `CSBUDDY_SPONSORS_TOKEN` repository secret if the installation token cannot read the sponsor listing.

## WebMCP verification

Set `SITE_URL` to a loopback production server (`127.0.0.1`, `localhost` or `[::1]`) with a stationary [RSS fixture](../worker/tests/rss-fixture.ts) and install Playwright Chromium. Run `bun run check:agents --browser` for public REST, MCP and native WebMCP, then `bun run check:webmcp` for registration, cancellation, schema validation, mobile reviews and reader filters. The browser test includes a simulated ToolManager and an unsupported browser. The simulation checks the draft contract independently of native browser availability. For Connections, run `bun run check:connections:webmcp` against the local demo or a Connections-enabled local instance. It intercepts management requests.

Run `bun run eval:webmcp` to generate and validate English and Turkish cases and mock results under `.performance/webmcp-evals`. The default run uses no provider. To evaluate tool selection, install [WebMCP Evals](https://github.com/GoogleChromeLabs/webmcp-tools/tree/main/webmcp-evals) on PATH, configure a model and pass its identifier explicitly, for example `bun run eval:webmcp --model ollama:qwen2.5:14b` with that model installed locally. The CLI runs each area separately with one worker. Compare success rate, argument accuracy, tool calls and token use on the same model. The cases use synthetic data. Keep private connection actions out of model runs.
