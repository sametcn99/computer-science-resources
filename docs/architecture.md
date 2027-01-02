# CSBuddy architecture

CSBuddy publishes a curated computer science catalog and a continuously refreshed RSS reader. The catalog is versioned as editorial data in Git. Feed discovery, publication and website enrichment run independently on the deployment host. Browsers own personal reading state. The application provides public HTML, Markdown, JSON and read-only A2A and MCP search. The archive header and RSS toolbar provide separate WebMCP guides and example prompts.

This document describes the repository implementation. The [maintenance guide](maintenance.md) covers commands, deployment and recovery. The [contribution guide](../CONTRIBUTING.md) covers editorial changes.

## System overview

```mermaid
flowchart LR
    Editor["Maintainers and contributors"] --> Git["Git repository"]
    Git --> Build["Bun and Next.js build"]
    Git --> Analytics["Catalog analytics workflow"]
    Analytics -->|updates| Report["docs/catalog-analytics.md"]
    Report --> Git
    Build --> Web["Web image"]
    Build --> Worker["Worker image"]
    Build --> Delivery["Webhooks image"]
    Web --> Auth["Sessions and passkeys"]
    Auth -->|signed requests| Delivery
    Web -->|personal feeds| Delivery
    LocalApp["Private client"] -->|signed ciphertext via app| Relay["Vault sync"]
    LocalApp --> Targets
    Runtime -->|read-only RSS events and active publishers| Telegram["Telegram publisher"]
    Git -->|compact category index at build time| Telegram
    Telegram --> Outbox["Private SQLite queue and history"]
    Telegram --> Channel["Official Telegram channel"]
    Runtime -->|read-only events| Discord["Discord bot"]
    Discord --> Subscriptions["Private subscriptions and delivery references"]
    Discord <-->|Gateway and REST| Guilds["Discord servers"]
    Runtime -->|read-only mount| Delivery
    Delivery --> State["Encrypted configuration and queue"]
    Delivery -->|signed jobs| Sender["Delivery and credential storage"]
    Sender --> Targets["Verified webhook destinations"]
    Browser["Browser"] --> Proxy["Coolify HTTPS proxy"]
    Agent["Crawler or AI agent"] --> Proxy
    Proxy --> Web
    Web --> Catalog["Compiled catalog and resource FTS5"]
    Web -->|private URL policy checks| Worker
    Worker --> Publishers["Publishers, icon providers, Tranco and OpenPageScore"]
    Worker -->|writes| Runtime["Persistent runtime SQLite"]
    Runtime -->|read-only mount| Web
    Web -->|aggregate activity| Metrics["metrics-data / analytics.sqlite"]
    Metrics --> Overview["Public analytics"]
    Web -->|navigation and delivery totals| Metrics
    Metrics --> Coverage["Coverage chart and delivery outcomes"]
    Coverage --> Overview
    Opens -->|RSS totals| Overview
    Web -->|hourly anonymous counters| Opens["outbound-data / outbound.sqlite"]
    Opens -->|read-only Most Read counts| Delivery
    Opens -->|read-only Most Read counts| Discord
    Web -->|public rankings| Telegram
    Git -->|catalog at build time| Discord
    Web -->|public rankings| LocalApp
    Browser --> Preferences["Local bookmarks, pins and reader settings"]
    Browser -->|explicit export and merge| Backup["Local JSON file"]
    Web --> Windows["In-process order, recommendation and facet caches"]
    Agents["MCP and WebMCP clients"] --> Web
```

| Layer | Responsibilities | Owning code |
| --- | --- | --- |
| Source catalog | Categories, topics, resource facts, editorial summaries, price and schema validation | [Catalog reader](../data/catalog.ts), [resource data](../data/resources), [schemas](../data/schemas) |
| Catalog analytics | Count unique pages, domains, categories, pricing and ranking coverage from Git | [Report generator](../scripts/catalog-analytics.ts), [catalog report](catalog-analytics.md) |
| Build | Construct the page map and search index, compile the catalog and produce the app, worker, webhook, Discord and Telegram images | [Catalog compiler](../web/scripts/build-catalog.ts), [Dockerfile](../Dockerfile) |
| Web application | HTML and JSON routes, search, RSS reads, recommendations, icons, agent discovery, A2A and MCP | [App Router](../web/app), [Next.js configuration](../web/next.config.ts) |
| Discord | Optional Guild Install bot with channel-specific filters, editable groups and reports | [Publisher](../discord/main.ts), [setup](discord.md) |
| Telegram | Independent, optional channel publisher with a persistent cursor, URL deduplication and editable groups of queued articles by publisher | [Publisher](../telegram/main.ts), [operations](telegram.md) |
| Worker | RSS discovery and refresh, preview and favicon enrichment, ranking data refresh, versioned catalog ordering, scheduling and publication | [Worker entry point](../worker/main.ts), [RSS loop](../worker/rss/loop.ts), [metadata loop](../worker/metadata/loop.ts) |
| Webhooks | Connection management, private feeds, matching, delivery and retries | [API](../webhooks/main.ts), [Queue](../webhooks/store.ts) |
| Persistent runtime storage | Feed data, two publication versions, runtime FTS5, enrichment and worker health | [Runtime schema](../worker/runtime.ts), [read connection](../shared/runtime/database.ts) |
| Browser | Resource bookmarks, article bookmarks, read history, RSS views and display preferences | [Catalog store](../web/app/store.ts), [RSS store](../web/app/rss/state.ts) |

The application uses TypeScript, Next.js App Router and React on Bun. Radix UI supplies accessible primitives, TanStack Virtual controls the resource window and Zustand persists browser preferences. SQLite access uses Bun's built-in driver. The Pages Router contains one handler for the precompressed RSS export.

## Repository layout

```text
web/             Next.js project, route handlers, UI, assets and the catalog compiler
worker/          Bun entry point, RSS and metadata loops, database writes and tests
webhooks/        Hosted gateway, matching engine, personal feeds and delivery service
connections/     Standalone Private client and local manager
vault-sync/      Encrypted snapshot relay and device leases
security/        Key provisioning, migration and service authentication
discord/         Guild commands, channel filters, reports and delivery queue
telegram/        Public channel publisher, reports and pinned index
shared/          Shared catalog, resource types, search primitives and SQLite readers
data/            Editorial JSON, RSS settings, redirects, schemas and catalog file loading
scripts/         Repository checks, benchmarks, import tools and Compose test fixtures
docs/            Architecture, maintenance, agent access and generated catalog analytics
```

The web and worker builds consume the editorial model and read contracts from `shared/`. Neither service imports the other service's implementation. The single root Bun lockfile and package manifest keep common versions and commands centralized. The Next.js launcher runs from `web/` while resolving the local storage and editorial input from the repository root. Compose uses separate targets in the root Dockerfile. The Hosted services, initializer and relay share the webhooks image. The standalone Private client has its [own build](../connections/README.md). Build outputs live in `web/.next` and `web/.search`. Local worker state stays in the existing root `.storage` directory.

## Catalog source and build

Each category under `data/resources` contains `category.json` and a `topics/` directory. A topic is either a single JSON file or a directory containing `index.json` and one JSON file per subtopic. The [catalog reader](../data/catalog.ts) interleaves the subtopic lists to build the parent. Parent and child collections share entries, so subtopics add browse paths without increasing the parent total. The catalog exposes the subtopic label alongside the parent topic. RSS keeps the parent label and carries the optional subtopic in the source payload for more specific filters. AJV schemas and application-level validation check fields, identifiers and summaries. An entry has a name, URL, short description, long summary and price. Optional search titles clarify ambiguous labels.

The [catalog model](../shared/catalog.ts) builds category, topic and price collections, navigation counts, the route map and compact card entries. It deduplicates identical URLs within each collection and interleaves topics on category pages. A detail page aggregates topic membership across the catalog. A plain HTTPS root URL uses the hostname as its slug. Other URLs use the hostname, a path stem when present and a digest of the original URL. [Resource moves](../data/resource-moves.json) record verified redirects and [catalog settings](../data/catalog-settings/) supply source-specific presentation and ranking choices. Route identity depends on the underlying URL.

[Optional popularity ranking](../shared/catalog-ranking.ts) combines the catalog sequence with Tranco popularity and OpenPageScore link authority. The catalog supplies up to 70 points on a logarithmic scale that gives the earliest editorial entries more separation. Tranco contributes up to 15 points on a logarithmic scale and OpenPageScore contributes up to 15 points from its published score. Missing external values contribute zero points. Equal totals follow the original catalog sequence. Global and category collections start with their own editorial sequences, and price filters inherit the unfiltered collection order.

Tranco matches the hostname first and falls back to the registered domain. OpenPageScore uses the registered domain. Both use the public suffix list with private suffixes when finding registered domains. Stack boundaries use consecutive matching source hostnames. The worker reads the last complete provider data from SQLite at startup and publishes a complete order for each collection in runtime SQLite. It refreshes Tranco through the metadata loop and queries OpenPageScore weekly or when the catalog changes. A single transaction publishes all collection orders and advances their version pointer. The browser pins one version for a set of numbered pages or virtual windows. The static HTML, search index and no-worker fallback use the editorial order. Popular Picks continue to read Tranco from runtime metadata.

The [Catalog analytics workflow](../.github/workflows/catalog-analytics.yml) runs when `data/` changes on `main`. It regenerates [the catalog analytics report](catalog-analytics.md) from the catalog and a separate SQLite database populated by both provider refresh commands. The report counts each exact URL once globally, rolls pages up to their registered domain, and shows category, pricing and ranking coverage. The workflow commits the generated document if its content changes. The site footer links to that document. The [GitHub Sponsors workflow](../.github/workflows/github-sponsors.yml) separately mirrors active, public sponsorships for the footer.

```mermaid
flowchart TD
    JSON["Category, topic and subtopic JSON"] --> Validate["Schema and editorial checks"]
    Validate --> Model["Ordered collections and stable resource identities"]
    Model --> Hashes["Catalog page fingerprints"]
    Hashes --> Bundle
    Providers["Tranco and OpenPageScore"] --> Rank
    Model --> Binary["web/.search/catalog.zst"]
    Model --> FTS["web/.search/resources.sqlite"]
    Binary --> Downloads["Catalog text and Scalar gzip files"]
    Scalar["Locked Scalar browser bundle"] --> Downloads
    Downloads --> Routes
    Binary --> Next["Next.js standalone build"]
    FTS --> Next
    JSON --> Sites["Editorial source inventory"]
    Sites --> Bundle["Worker image with worker.js"]
    Bundle --> Rank["Runtime SQLite catalog order publications"]
    Next --> Pages["Prerendered archive pages"]
    Next --> Detail["Resource pages generated on first request"]
    Preview["Runtime SQLite previews"] --> Detail
    Next --> Routes["Runtime route handlers"]
    Bundle --> Dates["SQLite page revisions"]
    Dates --> Sitemap["Dynamic sitemap"]
    Next --> Sitemap
```

- `web/.search/catalog.zst` stores a Bun-compatible structured serialization compressed with Zstandard. It preserves maps and shared rows. The compiler round-trips the snapshot and compares it with its inputs.
- `web/.search/resources.sqlite` stores public card payloads, collection relationships, order and the FTS5 index. The catalog snapshot keeps long summaries available for detail and Markdown rendering. Resource cards and search response payloads use short descriptions.
- `sites.input` is compiled directly from the editorial catalog and contains a compact inventory of URLs, names, slugs, descriptions, optional exercises and UTC `addedAt` timestamps for the worker. At startup the metadata loop mirrors dates and exercises into `resource_dates` and `resource_exercises`, both keyed by URL. RSS candidates carry a topic. The worker loads [feed mappings](../data/rss/sources.json) separately from the inventory. The worker image bundles this inventory, its entry point and the native image dependencies it needs.
- `revisions.input` passes the same canonical detail and collection fingerprints to the worker that the web app computes from its compiled catalog. Schema 7 stores each active path, hash and nullable timestamp in `page_revisions`. The sitemap ignores missing or mismatched dates during rolling deployments. See [maintenance](maintenance.md#page-revision-history) for initial history.
- Production loads the generated catalog and opens its search database read-only. Development imports the editable source and builds the resource index in memory. A catalog change reaches production through the next build. Publisher requests occur later in the worker, so the catalog can build offline after dependencies are installed.

The [web launcher](../web/run-next.sh) runs [build-downloads.ts](../web/scripts/build-downloads.ts) before development and production builds. The [download handler](../web/download.ts) serves `web/.search/llms-full.txt.gz` and `web/.search/scalar.js.gz` through Pages API rewrites. GET and HEAD share a weak ETag per file and vary by Accept-Encoding. Each process loads the gzip bytes on demand and keeps a decoded copy only after an identity request. The runtime sitemap continues to use current revision dates.

The compiler fingerprints the data, dependency versions and catalog and index code. It reuses both artifacts when their input fingerprint matches. Docker builds them in a separate cached stage and copies the pair into the Next.js build. CI restores the same pair from its catalog cache. The worker publishes live rankings independently and the browser upgrades the editorial fallback after hydration.

Compiled build files stay out of Git. The analytics report is tracked in Git. Build the catalog snapshot and search database together from the same input and Bun version. [Build script](../web/scripts/build-catalog.ts) · [Catalog loader](../web/app/catalog.ts) · [Worker catalog](../worker/catalog.ts)

## Web application and navigation

React components use Tailwind utility classes. Both `bun run dev` and the web production build compile the shared entry at [web/tailwind.css](../web/tailwind.css) into `web/.tailwind/` before Next.js starts. The dev command watches component sources and updates the generated stylesheet.

| Route | Purpose and rendering |
| --- | --- |
| `/` | The landing page introduces the archive, RSS reader, Connections, docs, agent tools and API. The interactive tour links to free catalog entries and previews sample posts, delivery recipes and AI agent tool calls. The prompts come from the shared agent guide. Switching examples changes only local component state. The tour closes with an Enter key illustration, a short invitation to explore challenges and courses, and a link to the full library at `/resources`. Home is the first sidebar link. The mobile menu follows the same order. |
| `/resources` and `/resources/…` | The catalog and API keep `/` as the full collection key. Legacy root URLs with `q`, `price`, `saved`, `sort` or `page` redirect to the archive. All resources, category, topic, price and numbered collection routes. The build generates route parameters. Static HTML includes the initial cards, links and structured data. |
| `/resource/[slug]` | Editorial summary, price, topic memberships, publisher link, recent posts and similar resources. The first request renders optional publisher text into the HTML from runtime SQLite. Next.js caches the page and revalidates it on demand after 300 seconds. |
| `/resources?saved=1` | All resources with the local Saved filter. The legacy `/saved` path redirects here. The URL holds only a filter flag and public query settings. |
| `/rss` | Dynamically renders the latest available publication. The first full grid contains 23 articles and a sponsor when more results are available. The reader handles article search, filters, views and later pages. |
| `/api/v1/…` | JSON catalog, detail, recommendation, RSS, sponsor and statistics endpoints. Resource and RSS reads share the validated browser-tool queries. |
| `/api-reference` | Standalone Scalar page with its own navigation and a self-hosted renderer. The route adds metadata in the document head. Loads the published OpenAPI document and sends requests to the current deployment. |
| `/about` | Project background, expandable category index and a filterable price table covering topics and subtopics with its [JSON export](../web/app/about/coverage.json/route.ts). |
| `/sponsor` | Static page with the same Resources spotlight and RSS cards used in the archive and reader, GitHub Sponsors and placement inquiries. |
| `/analytics` | Public dashboard with shareable date ranges, chart metrics, rankings and breakdowns. Local summaries supply activity, response status groups and delivery reasons. Coverage compares browser document requests with JavaScript loads. |
| `/api/analytics/summary` | Aggregated UTC date ranges, inclusive `from` and `to` in YYYY-MM-DD format. No external reports. |
| `/api/metrics` | Same-origin POST for bounded native events. RSS detail views use the existing RSS event route instead. |
| `/stats` | Worker status, queue information, counts and timings. The browser refreshes status every 30 seconds. |
| `/og/[id]` | On-demand Open Graph and Twitter PNG rendering for known content hashes. |
| `/bot` | CSBuddyBot identity, activity, in-browser Ed25519 verification, scheduling, local rule generator and contact. |
| `/bot/status.json` | Verification metadata and seven UTC days of aggregate counters. No per-host details. |
| `/bot/keys.json` | Public Ed25519 JSON Web Key Set from the worker, or an empty set until initialized. |
| `/robots.txt` and `/sitemap.xml` | Crawler policy and canonical discovery. |
| `/markdown/…`, `/llms.txt`, `/llms-full.txt`, `/.well-known/…`, `/openapi.json`, `/a2a` and `/mcp` | Alternate catalog formats and agent access. |

The [home route](../web/app/page.tsx) has its own client bundle that excludes archive controls. Opening the navigation drawer, hovering over a collection link or focusing it starts loading the shared archive code without requesting every category’s data. The initial illustration contains the final computer. The browser adds animation frames and transitions when motion is enabled.

The [collection route](../web/app/%5B...path%5D/page.tsx) sends one page of cards and lightweight navigation data to the browser. With JavaScript enabled, [Archive](../web/app/archive.tsx) provides search, sorting, price filtering, grid and list display and an optional virtualized list. Numbered links stay in the HTML after hydration. The **Go to page** field uses the same navigation as the numbered links so filtered results keep their query and sort order. [Navigation](../web/app/navigation.tsx) handles internal transitions and delayed loading placeholders. It records the visible resource before leaving a virtualized archive so back navigation can restore a content anchor.

Resources within an active virtual window trigger page requests as needed. The browser retains a small cache of fetched pages and mounts only the nearby rows plus any row needed for focus. For stacked results, the catalog returns consecutive source runs as start positions and lengths in the selected sort order. Row positions are independent of page-cache eviction. A pending page displays placeholders only for its missing slots. Pressing `End` jumps to the final rows and requests their pages. Editable controls keep native key handling. [Virtualized list](../web/app/virtual-results.tsx)

For text searches, saved lists and attribute filters, the results or recovery controls precede the sponsor and spotlight. The default archive retains its existing placement. Filtered results supply eligible slides, falling back to the price or collection picks while loading and for empty results.

Related resources are ranked using topic overlap, category, text signals, price and shared learning attributes. The list avoids repeating the current publisher and returns results in groups of six. Popular picks use an editorial fallback in the compiled catalog. First-page price filters keep the sponsored preview visible and display picks from the selected price tier when available. When a collection render has access to runtime ranks, it can incorporate Tranco and source diversity. Because collection routes are prerendered, a database write does not invalidate published HTML. [Recommendations](../web/app/recommendations.ts) · [Popular picks](../shared/popular.ts)

[Resource posts](../web/app/rss/resource-posts.ts) match catalog URLs to publishers in the current RSS publication, including URLs that share an exact feed. The current resource takes precedence over similar resources when a feed overlaps. Each group includes up to six unexpired posts and excludes catalog announcements. The selection gives each publisher a turn before filling the remaining places, then displays the selected posts newest first. Both HTML and Markdown include the initial selection. The browser hides expired links and merges additional batches by article ID.

Canonical paths, metadata, JSON-LD, navigation labels and social card descriptors derive from the catalog. The navigation, footer and browser tab share the bookshelf in `web/public/logo.svg`. The 404 illustration reuses the individual books from that SVG. Each book opens, flips through its pages and bounces off the inside of the lens. The sequence plays once and leaves the lens empty. Reduced motion and JavaScript-free views keep the original logo. The home hero uses six computer drawings from `web/public/editorial/home-computer.svg`. The Web Animations API scales each model as a single unit. Five differently shaped smoke bursts mask the transitions between models. The keyboards share staggered SVG key rows. The laptop lid rotates around its rear edge using a projected angle. The front, side and display edges thin as the lid opens, while the keyboard and hinge stay fixed. The display lights up after the back rotates out of view, revealing a Hyprland-inspired Linux desktop. An editor makes room for a terminal, then a system monitor tiles below it. The hardware sequence plays once. The desktop then loops simulated shell commands and CPU and memory readings while visible. The graph adds one sample per second, independently of the typing speed. The animation runs no commands and reads no device metrics. Users can pause the desktop or replay the hardware sequence. The standalone SVG, JavaScript-free page and reduced-motion view show a static desktop. Regenerate the PNG and ICO variants and bump the manifest and Apple icon versions when changing the mark. The shared wordmark uses the local six-glyph CSBuddy Display font, also used for the brand on social cards. Inter remains the interface font. Social cards use local fonts, category graphics and cached icons where available. The production app keeps Next.js ISR output in memory because its root filesystem is read-only. [SEO](../web/app/seo.ts) · [Social cards](../web/app/social.ts)

The home animation also has three standalone GIFs for sharing. The [square](../web/public/editorial/home-computer-1x1.gif) (1080 × 1080), [portrait](../web/public/editorial/home-computer-9x16.gif) (1080 × 1920) and [landscape](../web/public/editorial/home-computer-4x3.gif) (1440 × 1080) versions loop through all six models and one full terminal session in 29 seconds. The homepage continues to animate the SVG and loads none of the GIFs.

Missing pages return HTTP 404 and use the [shared error page](../web/app/not-found.tsx). Visitors can search the catalog from the header or follow links to the archive, subject index, RSS reader and documentation.

### Static documentation

The build scans Markdown files under `docs/` and generates the documentation homepage and one static page per file, preserving subdirectories. The title comes from the first level-one heading. Bun renders Markdown with raw HTML disabled. The renderer maps links between guides to local routes, links repository files to GitHub and generates SVG diagrams from Mermaid blocks. Each diagram has independent zoom, pan and fit controls. Drag a zoomed diagram, pinch on touchscreens or hold Ctrl or Command while scrolling. With the diagram focused, use + and - to zoom, arrow keys to pan and 0 to fit. Fullscreen is available on supported browsers. The static SVG and source remain readable without JavaScript.

The “On this page” links use level-two headings. As the reader scrolls, the current section is highlighted and marked with `aria-current="location"` in both the desktop sidebar and mobile contents. The links work without JavaScript.

The sitemap includes all guides. Add an optional summary and icon in `web/app/docs/` to customize a new guide’s listing.

## Search contracts

| Endpoint | Role |
| --- | --- |
| `/collection-search.json` | Resource search by collection, query, price and order. Returns the matching total and effective page. Flat pages contain up to 24 cards. In `mode=stacked`, use `pageCount` for navigation. The `slots` field counts page-local groups across the full result and `stacks` maps zero-based row offsets on this page to group lengths. Other rows occupy one position each. `mode=ranking` returns the active publication and `rank` pins it for the selected result set. |
| `/suggestions.json` | Up to five ranked catalog matches for quick suggestions. |
| `/related.json` | Additional similar resources for a resource slug, six at a time, with up to six recent RSS posts from that batch. |
| `/rss/search.json` | RSS full-text search, source and topic filters, date cutoff, sorting and versioned cursor pagination. Also serves initial publication data, source facets, public keys and selections by ID. |
| `/rss/meta.json` | Current RSS version, count and update time. With `?resources=1`, each group in `resources` starts with a publisher URL that has unexpired articles, followed by any catalog URLs sharing its feed. Cards link to `/rss?source=…` using the first URL. When a followable resource has no current articles, its RSS icon links to `#rss-feed` on the detail page. The `followable` list also allows following resources with pinned or successfully fetched feeds during publication gaps. The HTTP response has a 60-second public cache lifetime. |
| `/rss/posts.json` | Full public RSS JSON export for bulk consumers. Supports gzip and ETag validation. |
| `/preview.json` and `/site-icon/[host]` | Compatibility endpoint for publisher metadata and a separate publisher icon endpoint. Detail pages read SQLite directly. |
| `/health/live`, `/health/ready` | Uncached process liveness and web readiness. Readiness returns 503 if catalog search or a required RSS snapshot is unavailable. |
| `/worker.json` | Aggregate worker status, including runtime schema version, queue summaries and loop heartbeats. |

Resource search uses normalized, quoted FTS5 expressions with short technology terms, aliases and prefix matching. Collection membership limits scope. Exact URL and normalized-name matches are boosted ahead of weighted BM25. The default browser order uses the pinned worker publication when available and the editorial order otherwise. Text matches use the active catalog order to break ties. Name sorting and price selection use the same server-paginated endpoint. [Search normalization](../shared/search.ts) · [Catalog queries](../web/app/search-db/catalog.ts) · [FTS expressions](../web/app/search-db/common.ts)

RSS search covers article titles, publisher names, topics and summaries. A cursor carries a position within a publication and sort order. The browser sends the returned `version` and `next` using the same filters. A null cursor marks the end. If the version has expired, HTTP 409 tells the reader to restart from the newest publication. The date filter sends an absolute UTC `since` cutoff for the active selection, which remains stable while paging. Its comparison excludes undated posts. Repeat `topic` or `source` to select multiple values. Selections within one facet use OR. Different facets and text search combine with AND. [RSS search](../web/app/rss/search.json/route.ts) · [Reader requests](../web/app/rss/use-feed.ts)

[Source grouping](../shared/source-runs.ts) runs over the entire ordered collection before the server takes a page. Each numbered page stops after 24 visible groups or 96 resources, whichever comes first. A run split at the resource limit starts a fresh group on the next page. The server includes compact detail links for groups larger than five. Expanding them mounts the interactive cards. Continuous scrolling retains whole runs. Public HTML, structured data, share images, Markdown and revision hashes use the same page boundaries. An old flat page number beyond the new range redirects to the page containing its former first entry.

The default archive renders the grouped page directly in HTML. Filtered views use `/collection-search.json?mode=stacked` and saved results apply the same calculation after intersecting the selected keys. Disabling stacking uses flat 24-row windows. Infinite scroll uses raw offsets and the separate run index. Popularity (`?sort=3`), searches and personal lists opt into live ordering. The browser shares a 60-second ranking lookup and pins the result for each archive. A 409 triggers a single new lookup. The server rechecks publication membership on cache hits. Only unfiltered root pages use the two-order [page boundary index](../web/app/search-db/windows.ts). The first request materializes the authoritative ID and URL order. Subsequent requests look up only the visible IDs. Filtered stacked pages compute the ordered ID and URL list once per request, derive counts and group boundaries from the list, then fetch payloads by visible ID. These filtered lists are never cached across requests. `rank=latest` returns the chosen hash in `X-Catalog-Rank` or `editorial` when no publication exists. `Server-Timing` reports hit, miss or bypass. Recommendation results use a separate 128-entry LRU for the first 13 candidates.

The All grid reserves one of the first 24 positions for the sponsor. The next load starts with the buffered article or complete publisher stack. The final batch shows every remaining article. List and compact views show the entire batch. When a bounded seed is available the reader renders publisher groups before hydration. The dynamic reader sends the default 24 posts and only the extra rows needed to finish the first 24 source groups, up to 96 articles total. Larger groups use the regular complete-group endpoint. The initial reader gets a publisher count. The full picker loads on demand. Topic counts and publishers are cached for at most two validated publications. An open, visible reader polls metadata once per minute and offers an explicit refresh. Unread filtering reuses available rows from the same publication, fetches missing IDs in batches of 24 with at most two requests at a time and assembles in public order before committing the window.

Resource bookmarks, RSS unread filtering and bulk read actions can request public IDs and URLs through `mode=keys`. The browser matches public identities to local state and can ask for the next batch using `pick`. Saved feeds use locally stored article copies, so a saved article remains available after it leaves the active publication. [Resource page loader](../web/app/load-resource-rows.ts) · [RSS reader](../web/app/rss/reader.tsx)

### Advanced search and discovery

[The command palette](../web/app/discovery/panel.tsx) uses a [shared parser](../shared/discovery.ts) and independently paged resource, article, library and tool results. [Tool matching](../web/app/discovery/tool-search.ts) runs in the browser against the registry. All previews three matches for plain queries. Tools keeps the search local and opens the first match on Enter. It submits public terms to `/discovery/search.json` only on explicit search. Both public queries use bound parameters, a contentless FTS5 index and [typed facets](../shared/discovery-index.ts). The catalog checks its current ranking version and RSS checks its publication version. On a conflict, restart just that provider. Library results and saved-only queries use browser data. For unread and followed queries, apply private predicates to public windows locally. Never send subscription lists or note text. Existing catalog, RSS and delivery searches keep their original syntax.

[The worker](../worker/rss/discovery.ts) indexes eligible text for new and reused rows. Schema 13 rebuilds both cursor generations. Normal publication cleanup removes associated dates, facets, text index entries and [story memberships](../shared/rss/stories.ts). Grouping is optional and runs after reader filters. Expanding a group retains individual links and actions. Public delivery tools still get individual posts.

[Start](../web/app/start/dashboard.tsx) merges bounded public windows with ordered queue entries and visible unread posts. Its visit interval is fixed from the previous active instant (exclusive) to the returning session start (inclusive). Times, suggested links, screen privacy and opt-in action counting are per device. The offline library and opt-in Start workers have separate scopes and cache names. The [publisher calendar](../web/app/discovery/calendar-data.ts) counts retained posts in a single publication transaction. Neither endpoint extends retention.

[Start settings](../web/app/start/preferences.ts) use a separate validated `csbuddy-start-v1` record. The [activity log](../web/app/start/activity.ts) is optional, device-local and excluded from configuration transfer. The v5 library remains the owner of saved resources, article marks, queue order and follows. The [widget registry](../web/app/start/widget-registry.ts) selects a layout. Cards share one [brief](../web/app/start/use-brief.ts) with independent, version-bound 48-item cursors. A stale cursor restarts both lists. Interest ranking, exclusions and progress stay local. [Daily content](../data/start/) uses stable IDs and local calendar dates.

The [trends endpoint](../web/app/discovery/trends.json/route.ts) reads retained headlines from one active publication. The [ranker](../web/app/discovery/trend-data.ts) matches reviewed aliases, collapses canonical URLs and syndicated stories, and counts distinct registered publisher domains in equal windows. It returns up to five topics and pages of twelve examples. The in-process cache expires on a publication change, a window boundary, item expiry or at most five minutes. A stale version returns 409. Filtered examples can be fewer than public counts. No extra database or publisher fetch is needed.

The [tool editor](../web/app/tools/editors/panel.tsx) selects a category module by route ID. Local inspection and previews operate within one tool. [Saved settings](../web/app/tools/editors/storage.ts) use a per-tool `csbuddy-editor-v1:` key. Named presets and projects use the separate `csbuddy-tool-projects` IndexedDB database. They are independent of Start transfer and profile backups. A project consists of a four-byte header length, UTF-8 JSON metadata and optional binary files in order. Loading checks the version, tool ID, field types, source count and byte limits before replacing editor content.

[Build Start](../web/scripts/build-start.ts) builds a worker for each distinct entry in the [tool registry](../web/app/tools/registry.ts) and a separate offline entry point. Related tools share a bundle. Most tools start an isolated worker and terminate it on completion, cancellation or timeout. The [lab worker](../web/kit/lab.ts) loads a fingerprinted [engine bundle](../web/scripts/build-engines.ts) and its assets from CSBuddy on demand. Selected files and typed input pass directly to a disposable worker in the browser. The directory identifies tools that use WebAssembly by engine. Large bundles and Wasm files stay outside the default offline kit. Readers can explicitly cache the engines they need for offline Start. The build hashes the kit contents and service worker to version worker requests and offline cache keys. The service worker embeds the offline HTML so edge transformations cannot alter the installation. The shell resolves its local URLs against the installed version. Both kit installation and engine downloads use integrity-checked requests in an atomic `Cache.addAll` operation. Saving an engine also [refreshes an existing offline installation](../web/app/start/kit.ts). Previous packages remain available if a download fails. Fingerprinted engine files can be reused across tools without downloading the same binary again.

The [license directory](../web/app/notices/page.tsx) is separate from the offline kit. Its [build step](../web/scripts/build-notices.ts) reads the Bun lockfile, installed package notices, font and artwork attributions and registry declarations for platform-specific dependencies. The directory and individual reading pages are static. Filtering stays in the browser. The Markdown representation of `/notices` links to the same components. The legacy engine notices URL redirects to the directory.

[Mermaid](../web/app/tools/mermaid-render.ts) uses the worker to locate a fingerprinted browser bundle. It needs DOM layout, so it renders in an opaque-origin sandbox with a pinned script, network access disabled and a private reply channel. The application displays sanitized SVG through an image. The optional interactive embed contains recoverable source and contacts Mermaid Viewer only when the exported embed loads. The directory and command palette search metadata locally. [The opt-in worker](../web/kit/worker.js) handles navigation to `/start` network first. It preloads only the kit manifest, including local tool code and first-party lesson content. It never stores the live page, discovery responses, RSS, trend evidence, publisher previews or tool input. [The new-tab package](../web/new-tab/) opens the canonical site in the top-level tab and has no host permissions.

```mermaid
flowchart LR
    Catalog[Catalog] --> Brief
    Feed[Published RSS] --> Brief
    Feed --> Trends[Public feed trends]
    Brief --> Start
    Trends --> Start
    Device[Browser settings and library] --> Start
    Lessons[Reviewed lessons] --> Start
    Lessons --> Kit[Optional offline kit]
    Tools[Local utility workers] --> Kit
    Tools --> Start
    Tools -->|On demand| Engines[Optional engine bundles]
    Engines -->|Save engine offline| Cache[Versioned engine cache]
    Extension[Optional new tab] --> Start
```

For a build-time rollback, set `NEXT_PUBLIC_CSBUDDY_DISABLED` to a comma-separated subset of `search,queue,random,visits,start,stories,calendar,workspace,personalization,learning,trends,tools,offline-start,new-tab` before building. Keep v5 backup readers available when disabling queue controls. Follow the [worker migration instructions](maintenance.md#rss-search-visibility) before changing the deployed schema.

## RSS and enrichment worker

One Bun process runs RSS, metadata and [catalog ranking](../worker/catalog-ranking.ts) concurrently against the same SQLite database. Only RSS and metadata contribute heartbeats to worker readiness. On startup the worker reconciles the queues with the built inventory, keeps data for active sources and removes orphaned sources and jobs. The worker can also reconcile the inventory with `--init` without fetching publishers. The RSS loop checks [worker settings](../data/rss/README.md) before each batch, validates changed files together and reconciles the store before polling. A failed reload keeps the last valid settings. Reader presets and Connections recipes use the same directory at web build time. RSS discovery covers every category and prefers the **Articles & Research** listing for a repeated URL. Bash Shell Scripting Wikibook, Crackmes and VetBoss remain in the resource catalog and are excluded from RSS discovery. The worker also ignores the shared Wikibooks RecentChanges feed and detaches cached mappings on startup. The Hacker News front page, New, Ask, Show and Jobs have pinned feeds. Other Hacker News pages remain catalog links because they advertise the same front page feed.

```mermaid
flowchart LR
    Sites["Worker source inventory"] --> RSS["RSS loop"]
    Rules["data/rss JSON rules"] --> RSS
    Sites --> Meta["Metadata loop"]
    Ranking["Ranking inventory"] --> Order["Catalog ranking loop"]
    Authority["OpenPageScore"] --> Order
    Order --> DB
    RSS --> Discover["Discover RSS or Atom"]
    RSS --> Poll["Refresh due feeds"]
    Discover --> Publishers["Publisher sites"]
    Poll --> Publishers
    Discover --> Store["Sources and feed cache"]
    Poll --> Store
    Store --> Publish["Build and commit a publication"]
    Publish --> DB["Runtime SQLite"]
    Meta --> Preview["Page preview and favicon jobs"]
    Meta --> Rank["Tranco rank job"]
    Preview --> DB
    Preview -->|RSS and Atom hints| Discover
    Rank --> DB
    RSS --> Heartbeat["Heartbeats and batch history"]
    Meta --> Heartbeat
    Heartbeat --> DB
    DB --> Web["Resource pages, RSS, icons, previews and status routes"]
```

### Catalog announcements

The [RSS worker](../worker/rss/announcements.ts) records the first inventory without sending announcements. It maintains a persistent URL history in SQLite independently of the active catalog and 30-day feed retention. Subsequent new entries become `kind: "resource"` posts linked to their CSBuddy detail pages. The worker combines these with external posts before indexing, sorting and publishing. History and RSS events commit in one transaction. The Discord and Telegram publishers and matching Hosted connections consume the same events. The client calculates **NEW** from the editorial `addedAt` timestamp for 168 hours, including initial inventory entries.

### Discord delivery

The publisher evaluates categories from the build-time catalog and uses the same keyword matching and ranking snapshots as Connections. It reads the worker and outbound databases without writing to them. Its private volume stores subscriptions, references to worker events and the last editable message per channel. The bot rereads the current event before delivery so removed items and reader-only excerpts stay out of the message. The Gateway handles commands with the Guilds intent. Only the Discord service receives its token.

### RSS discovery and refresh

1. Each cycle selects up to 100 due feeds (at most eight per hostname) and one discovery candidate per hostname, up to twice the configured concurrency (16 by default, capped at 32). Jobs for a hostname run sequentially. The worker waits five seconds between batches while work remains due and one minute otherwise.
2. A verified `feedUrl` in [source pins](../data/rss/sources.json) enters the refresh queue immediately. For other resources, discovery recognizes direct XML feeds and checks the first 512 KiB of HTML for same-domain links. Preview jobs queue feed hints in SQLite. Discovery checks hints, HTTP Link headers, HTML alternatives and labeled anchors. A standalone homepage can lead to one linked publication archive. Common paths rotate across attempts and stay scoped to the collection on shared hosts. The worker reuses verified mappings and accepts new feeds only after parsing dated entries.
3. The [downloader](../worker/download.ts) checks [robots.txt rules](../worker/robots.ts) for every origin and redirect target before fetching content. It downloads feeds with ETag and Last-Modified validators where available. Parsing removes markup from display text and validates article URLs. Legacy HTTP permalinks on the feed host are upgraded to HTTPS. When multiple pages advertise one feed, the explicitly mapped source takes priority. [Publisher rules](../data/rss/publishers.json) can assign site-wide articles a separate source URL and topic so a general blog does not appear under one exercise or lesson. Section-specific entries such as Real Python quizzes retain their catalog source. A publisher’s own entry takes precedence over duplicates from Hacker News and the DEV Community feed. It retains up to 20 entries per feed with a publication date in the last 30 days. Conditional responses avoid reparsing. [Section filters](../data/rss/filters.json) run before the 20-entry limit. Configured [HTML indexes](../worker/rss/indexes.ts) supply original publication dates or restrict entries to links in a section.
4. Successful feeds receive a new interval based on publication cadence and age, from 10 minutes to one day. Failures retain cached articles, use increasing retry delays and respect a longer `Retry-After`. Unmatched sources retry after six hours, one day, three days and then weekly. Transient network failures use the shorter feed retry schedule.
5. When content changes or a post expires, it trims cached feeds, excludes English Wikibooks account creation notices, [groups Rosetta Code revisions by task](../data/rss/normalization.json), deduplicates JAIR articles by article number and other posts by article URL, orders by publication time, hashes the JSON and atomically publishes the manifest, positions, search rows, source facets and gzip export. An unchanged hash leaves the current version intact.

[Feed parser and discovery](../worker/rss/feeds.ts) · [Scheduling and publication](../worker/rss/store.ts) · [Hostname scheduling](../worker/rss/hosts.ts)

### Article details, redirects and Most Read

The worker adds optional `articleId` and `expiresAt` (Unix milliseconds) to external posts. The canonical `url` remains the deduplication and local bookmark key. Optional `publisherUrl` preserves publisher campaign parameters. Referral links append missing UTM fields, skipping recognizable signed URLs. Resource announcements keep their own catalog URLs.

[Publisher controls](publisher-requests.md) use [shared rules](../shared/rss/rights.ts) and schema 13. The worker reconciles retained events, feed caches and both search generations in the publication transaction. Display text can differ from the compressed export. Versions track the reader snapshot. Public exports and API responses omit restricted excerpts. The reader requests display data using `X-CSBuddy-Reader` with a separate response variant. Display text is public and the header is not an access control.

The app sweeps orphan counters after policy changes. Telegram and Hosted recheck pending work against the policy version. Encrypted delivery envelopes include the constituent posts so a digest can be rendered again without a withdrawn item. Updated Private clients refresh restrictions through the public event endpoint. Article and publisher blocks use deterministic hashes, which can be matched against known URLs. Independent copies remain with their recipients.

Schema 6 indexes the existing event payload. Active events gain IDs in place without replaying the delivery cursor. The feed summary is capped at 240 characters. No article body is fetched for detail pages. Events can outlive a feed's 20-entry window. The first publication date sets the 30-day deadline for the event, queues, counters and detail page. Expired paths return 410 from the timestamp in the public ID without a permanent lookup. The worker prunes the feed and search generations during publication. Telegram and webhook queues prune independently. Digests expire with their earliest article. Drain older webhook jobs before upgrading because untraceable legacy payloads expire during migration. Browser saves and third-party messages remain under the recipient's control.

| Route | Behavior |
| --- | --- |
| `GET /rss/post/{articleId}` | Temporary detail page with conditional indexing, a canonical URL and related links |
| `GET /rss/sitemap.xml` | Active eligible details, with numbered parts above 10,000 URLs |
| `GET /indexnow.txt` | Optional public proof for RSS notifications, otherwise 404 |
| `GET /go/{articleId}?via=telegram` | 302 to the stored destination. Discord uses `via=discord`. Detail buttons use `via=detail`. Missing, repeated or unrecognized values have an unknown source. |
| `POST /api/rss/events?id={articleId}&via=reader` | Same-origin browser notification. Other accepted values are `homepage`, `most_read`, `view`, `publisher`, `share` and `save`. |
| `GET /rss/most-read.json?window=7d` | Ranked rows with `opens`, `outboundOpens`, `detailViews`, `shares` and `saves`, total and next offset. Defaults to `24h`. Supports reader search, topic and source filters. |

Article pages show up to five recent unexpired posts from the same publisher. The current feed supplies up to four additional posts from distinct other publishers. SQLite FTS5 matches headline terms against titles and summaries, giving titles more weight. Recent posts in the same topic fill any remaining slots. Eligible posts have a study guide with up to three concepts, three learning resources and three practice resources. Other posts retain catalog full-text search recommendations. Both paths select at most one resource per registered domain. Private suffixes keep independently hosted sites such as distinct GitHub Pages sites separate.

Schema 12 stores decisions, hashes and study links in `rss_search`. Event edits invalidate the decision and deletions cascade. The [publication transaction](../worker/rss/store.ts) fills missing decisions and rebuilds them when the worker inventory reloads. The `rss_search_visible` view deduplicates results. The app and [IndexNow scheduler](../worker/rss/indexnow.ts) also check expiry at read time. The scheduler compares current IDs and digests to `rss_indexnow_sent` and removes acknowledged withdrawals. See [RSS search visibility](maintenance.md#rss-search-visibility) for thresholds and reporting.

The [request classifier](../web/app/metrics/traffic.ts) requires a GET document navigation with an HTML Accept header, a browser agent and user activation (`Sec-Fetch-User: ?1`) to count a redirect. It excludes recognizable crawlers, prefetch, link previews, RSC traffic and opt-outs. An unverified request still reaches the publisher. Browser requests without these headers can be missed and forged headers can pass. A qualifying GET adds one redirect to the source breakdown. Only explicit Telegram or Discord links can also credit a social open. An unknown source gets no detail or social attribution.

The [analytics summary](../web/app/metrics/summary.ts) reads older `RSS detail`, `RSS telegram` and `RSS discord` click rows as redirects. Earlier detail rows also contain unknown sources and retain a separate `legacy` label. New redirects use `publisher_redirects` and article button clicks use `RSS publisher`. This preserves historical rows even when old and new servers write in the same UTC hour. The RSS rate divides article button clicks by article views measured since the change. Both counts use the same reporting period.

The app writes aggregated counts to `CSBUDDY_OUTBOUND_DB` in the separate writable `outbound-data` volume. Local runs default to `outbound.sqlite` in the storage directory. The worker database remains read-only to the web service. The app checks expired counters at startup and every minute. Rankings cover the current UTC hour and the preceding 23 or 167 hour buckets. The ranking adds credited detail views and tracked outbound opens. Existing counts stand until expiry.

The [browser](../web/app/rss/open-keys.ts) uses a random key per article for 30 minutes from the first credited action. A Web Lock coordinates tabs around a bounded list in local storage, separate from profile backups. Blocked storage falls back to page memory. Fresh profiles, cleared storage, eviction and clients without locks can produce additional opens. These are activity totals, not unique readers.

The [event route](../web/app/api/rss/events/route.ts) requires a fresh `X-Event-Id` per browser click and uses the reusable `X-Open-Key` for public website opens. Inside the delivery transaction a conditional insert or update in `recent_opens` credits only the first action or an expired key. Server time governs expiry. The app clears expired keys and removes keys for withdrawn articles alongside their counters. Responses include the stored `X-Article-Opens` and remaining window in milliseconds in `X-Open-Remaining` when available. Older clients without a key still contribute analytics. A retry of one delivery never duplicates analytics.

Homepage, reader, Most Read, Details and publisher actions share that window. The original article button sends a `publisher` POST. Each accepted delivery counts one publisher click, including during the cooldown. The accompanying GET affects redirect diagnostics only. Browser events may be blocked or lost. Redirect totals include direct requests, so the two measures can differ. Verified Telegram and Discord redirects use a separate constant marker cookie restricted to the article’s redirect path for up to 30 minutes. Blocked cookies or simultaneous first redirects may count twice. Preview requests, opt-outs and unverified redirects receive no marker. Navigation does not wait for the browser POST.

Shares and saves are independent counters and do not affect article order. An article needs at least one open to appear in Most Read. A completed browser share or a successful clipboard fallback from Share counts once. Copy original link, cancellations and failed copies are excluded. Saves count new RSS bookmark additions, including saving again after removal. Removal, Undo and backup imports do not count. The counters record actions, not current bookmark totals or unique readers. Article detail pages show cumulative opens, saves and shares since publication, including zeroes. The browser uses confirmed server totals for opens. Saves and shares update optimistically. The table contains no IP addresses, user agents or user IDs. Counter failure leaves outbound navigation available.

Run `bun run check:rss` for isolated link and expiry tests and `bun run check:rss-ui` against the local fixture server for reader and detail flows.

### Publication lifecycle and pagination

```mermaid
sequenceDiagram
    participant W as Worker
    participant D as SQLite
    participant A as Web app
    participant B as Browser
    W->>D: Commit version A with results and export
    B->>A: Open RSS
    A->>D: Read current manifest
    A-->>B: Version A and first 24 articles
    W->>D: Commit version B and retain version A
    B->>A: Load more with the version A cursor
    A-->>B: Next results from version A
    W->>D: Commit version C and expire version A
    B->>A: Continue using the version A cursor
    A-->>B: HTTP 409
    B->>A: Request latest manifest and restart the results
```

Two adjacent versions can share unchanged article payloads and FTS5 rows. Slot-specific positions support newest and oldest ordering. When a catalog source is removed or an article exceeds the retention window, the worker drops every publication containing that content. It keeps unaffected versions and deletes unreferenced articles and FTS rows in the same transaction. Startup also applies retention to existing volumes. Client-saved copies live in browser storage and can remain available after a post expires. With no first publication, the page renders an empty feed and checks periodically. Once a publication exists, the reader holds its version until a new navigation or an expired cursor requires a refresh.

The full export uses a Next.js rewrite to [the Pages API handler](../web/pages/api/rss/posts.ts). The handler supports GET and HEAD, serves the stored gzip bytes to compatible clients and keeps the active version cached in memory. The reader itself uses the smaller paginated and facet endpoints. Its optional Infinite scroll preference observes the end of the current results and requests one cursor page at a time. After the feed grows beyond 48 display slots, grid, list and compact views use measured virtual rows. Opening a stack inserts its articles into the display order. Fetch limits and cursor offsets still count individual posts. The Load more button is also available for keyboard and manual navigation. A publication refresh resets the automatic mode to the first page before requesting more.

### Metadata, favicons and rankings

Metadata jobs track pages by original URL and favicon jobs group work by hostname. The loop processes due work in batches with a 30-second deadline. Default concurrency is six hosts. Successful previews are revisited after 30 days, favicons after 60 days and Tranco ranks after one day. Errors keep the most recent usable data and reschedule the job. Removed catalog entries and unreferenced image data are cleaned up on reconciliation.

Site HTML is parsed for a title and approved descriptive metadata. Favicon discovery tries publisher icons and can fall back to a Google lookup using only the hostname. Supported icon formats are decoded with input limits and resized to 64 × 64 WebP. A content digest deduplicates image bytes across hostname mappings and serves as the ETag. The app uses bundled brand marks or initials when suitable images are missing. Tranco downloads are streamed and validated before replacing rank records.

[Metadata loop](../worker/metadata/loop.ts) · [Job scheduler](../worker/metadata/schedule.ts) · [Site refresh](../worker/metadata/sites.ts) · [Icon and preview parsing](../worker/metadata/preview.ts) · [Tranco refresh](../worker/metadata/ranks.ts)

## Data ownership and schema

```mermaid
flowchart TD
    Git["Editorial source in Git"] --> Catalog["Build artifacts in app image"]
    Catalog --> R["resources.sqlite"]
    Catalog --> Z["catalog.zst"]
    Run["csbuddy.sqlite on the storage volume"] --> Feed["sources and feeds"]
    Run --> Pub["publications, articles, positions and terms"]
    Run --> Assets["previews, icons, images, ranks and tranco"]
    Run --> Ops["jobs, job_runs and worker_state"]
    Local["Browser localStorage"] --> Archive["cs-resources"]
    Local --> Reader["cs-resources-rss"]
    Local --> Profile["csbuddy-profile-v1"]
    Local -->|confirmed import or export| File["JSON v5 library"]
    Local --> Copies["IndexedDB recovery versions"]
    Local --> Viewer["Offline viewer"]
    Cache["Cache Storage · viewer HTML and JS"] --> Viewer
```

| Store | Contents and lifecycle |
| --- | --- |
| `web/.search/resources.sqlite` | Read-only image artifact with `items`, `item_tags`, `collections`, `membership` and resource FTS5 `terms`. Rebuilt from Git. |
| `web/.search/catalog.zst` | Read-only image artifact with ordered collections, routes, navigation, editorial descriptions and indexes used by page renderers. |
| `/storage/csbuddy.sqlite` | Mutable runtime database. Stores the discovered feed mapping, retained feed posts, published exports, article search, website enrichment and worker state. Survives image replacement. |
| `/metrics/analytics.sqlite` | App-only hourly totals, short-lived delivery receipts, minute counts, diagnostic start times and fixed delivery and HTTP status groups. |
| `/outbound/outbound.sqlite` | The app writes anonymous hourly counters. Hosted and Discord read them for rankings. Telegram and Private use the public ranking endpoint. |
| `discord-data` | Per-channel filters, pending event references, report dates and the last editable message. See [Discord delivery](../discord/README.md). |
| `telegram-data` | Channel identity, cursor, queued payloads, URL history, report and index state. See [Telegram delivery](../telegram/README.md). |
| `vaults` | The relay stores the latest encrypted snapshot, device metadata, challenges and short-lived leases. Keep [independent Private backups](private-connections.md#recovery-and-optional-sync). |
| Hosted data | Separate SQLite volumes for grants, encrypted configuration and provider credentials. Independent key volumes mount read-only at runtime. |
| `cs-resources` | Browser storage for resource URLs, up to 150 recent card copies, three explicit public pins and layout preferences. |
| `cs-resources-rss` | Browser storage for saved article copies, read URLs and available read timestamps, display choice, infinite-scroll preference and user-created RSS views. |
| `csbuddy-profile-v1` | Local follows, snoozes, hidden or muted content, collections, private links, notes, comparisons, recent resources and reader preferences. |
| `csbuddy-library` | Up to five IndexedDB recovery copies shared by manual versions, exports and pre-import snapshots. |
| `csbuddy-viewer-*` | Cache Storage holds the two static offline viewer files. Saved content comes from localStorage. |

The runtime database uses WAL mode and foreign keys. The web container has a read-only volume mount and its connection also enforces `query_only`. The worker owns the writes and the SQLite side files. Keep the main file, WAL and shared-memory files on the same local volume. Ordered migrations run through `PRAGMA user_version` within an immediate transaction. The version-1 migration adopts unversioned volumes, checks foreign keys and checks that existing article IDs have search rows. A failed migration rolls back. A runtime binary rejects versions it does not support. [Schema and migrations](../worker/runtime.ts) · [Read-only runtime connection](../shared/runtime/database.ts)

A single saved resource can render from the browser for 24 hours when its catalog ID matches. Legacy URL-only saves, stale copies, multi-item ordering and text filters use the public identity index. A missing match leaves the bookmark intact. [Reading list exports](reader.md#back-up-saved-items) contain bookmark URLs and saved RSS posts. They exclude read history, pins and display settings. Import validates the backup and merges only new URLs after preview. Undo for bulk read changes affects only previously unread matches.

Transient feedback uses [the shared notification component](../web/app/notice.tsx). The site and Private client each mount a notification region. Modal panels use a local instance inside their focus boundary. Each region keeps the latest two temporary messages and one persistent Undo action in memory. A repeated message refreshes its timeout. A matching item key replaces obsolete bookmark feedback. Clipboard values never appear in notification text. Validation errors and recovery instructions remain next to the relevant controls.

[Profile](../web/app/profile/profile.tsx) combines three browser stores. Collection rows first resolve against stored item references. Catalog browsing, explicit lookups of older addresses and shared resource links load the full directory. Following filters public 72-row slices in the browser. If a subscription is absent from the initial slice, it can check up to two additional slices automatically. A publication change resets the cursor. No subscription list is sent. [Backup validation](../web/app/profile/backup.ts) checks full v3, v4 and v5 files before conversion. [Restore](../web/app/profile/restore.ts) rechecks the preview, records a recovery version and rolls back failed writes. Damaged stores are retained only as raw copies for manual repair. See [reader recovery](reader.md#export-a-local-library).

CSBuddy has no account database. Resource bookmarks and RSS read history stay in the browser. The RSS filter state can be shared as a URL with search text, topic and source selections, relative date range, sort and the selected tab. Applying a view reconstructs the controls, while the recipient's own storage determines what is unread or saved. Saved-view names stay local. The Feed views panel includes presets for daily unread posts, engineering, research, Hacker News, DEV.to, technical articles, security, machine learning and individual blog subjects. Platform filters match the credited source URL across catalog topics. The API lists platform counts separately because they overlap the topic totals. Users can name, reopen and delete saved combinations. The filter panel stages changes before applying them and lists every publisher in the active RSS publication. The filter strip combines configured shortcuts with active selections in two rows. Extra items open the full filter panel. Directory failures can be retried there independently of article results. [Reader tools](../web/app/rss/reader-tools.tsx) keep display preferences separate from saved queries and confirm the scope of bulk read actions. The navigation drawer, RSS panels and agent card use entry and exit animations and honor reduced-motion preferences. [Filter state and presets](../web/app/rss/filters.ts) · [Filter controls](../web/app/rss/filter-controls.tsx)

## Agent and crawler interfaces

The public `/agents` guide documents connection options, browser tools, prompts and workflows. The header links directly to `/agents`. The RSS reader keeps its own Ask AI dialog for reader prompts and private tool permissions. The guide, sponsorship and about pages serve WebP covers in their initial HTML. Cover entrance animations respect reduced-motion preferences.

All catalog representations use the same editorial source and search index. [The request proxy](../web/proxy.ts) serves Markdown for matching archive and resource routes when the client prefers `text/markdown`. HTML and Markdown share the same collection and detail identities. The site advertises discovery links and exposes these surfaces.

- `/llms.txt` outlines the archive and lists search entry points. The public search skill and `/api/v1` share its community submission policy and contribution guide. GitHub handles submissions and [evidence checks](editorial-workflow.md#check-new-community-submissions). `/llms-full.txt` enumerates distinct resources with short descriptions and links.
- `/.well-known/search?q=…` returns up to 20 ranked Markdown results. `/openapi.json` describes the catalog, RSS reader, Connections management, private feed formats, project data, exports and agent protocols. The webhook service and OpenAPI generator share [the connection schema](../shared/connection-schema.ts). The API catalog links to the specification and standalone Scalar explorer.
- The A2A Agent Card at `/.well-known/agent-card.json` declares a A2A 1.0 interface using JSON-RPC 2.0 at `/a2a`. A `SendMessage` call with text search terms returns a direct response from the same full-text query used by Markdown and MCP. DNS-AID uses `_index._agents.csbuddy.dev` as the discovery entry point. [Agent access guide](agent-access.md)
- Remote MCP shares the eight structured tools and also returns Markdown through `search_resources`. Immutable tool schemas are shared across requests. Each request has its own server and transport. The MCP server card, agent skill index and checksum, ARD and AI catalog documents help clients discover the service.
- `/mcp` exposes one stateless, public Streamable HTTP tool named `search_resources`. It validates a query and uses the same search function as the public Markdown endpoint.
- The search form exposes `search_resources` declaratively where catalog search is available. The root layout registers eight structured WebMCP tools for category discovery, filtered catalog browsing, single and batch profiles, recommendations, RSS source discovery, facets and post search. Browsers with WebMCP load the tool definitions from `GET /api/webmcp`. The browser sends bounded, validated arguments to `POST /api/webmcp`. The handler uses the compiled catalog, its SQLite search index and the same runtime RSS query as the reader. The tools read public data without cookies or access to browser storage. [Tool definitions](../web/app/webmcp/schema.ts) · [Agent access guide](agent-access.md)
- The [browser registry](../web/app/webmcp/registry.ts) selects one registration API and aborts an entire group on failure or unmount. [Client instrumentation](../web/instrumentation-client.ts) signals pending hydration when supported. Shared reads carry standalone output schemas derived from OpenAPI. Catalog reviews share the profile comparison table and only write on explicit user action. Reader previews keep temporary filters out of navigation history until accepted.
- The RSS drawer registers a separate set of [browser-only tools](../web/app/rss/connection-actions.ts) on Connections-enabled instances. Four setup tools load by default. The user can enable six private tools for the current reader visit. They share the drawer's API client and recipe builder, request user approval for private results and management actions, and unregister on unmount. They never enter the public REST tool dispatcher, remote MCP registry or A2A. [Connection tool guide](agent-access.md#browser-tools-for-rss-connections)
- The agent guide offers copyable prompts for the public archive and RSS reader.

## Security boundaries

- The HTTPS proxy exposes the app. The worker, bot publishers and internal Connections services have no published host ports. Docker runs the services as the unprivileged `bun` user with read-only root filesystems, all capabilities dropped and privilege escalation disabled. All services have memory and PID limits. The app, worker and bot publishers also have CPU, temporary storage and log rotation limits. The worker has a dedicated discovery network in Compose. Coolify can also attach services to its project network.
- The worker downloader requires HTTPS, rejects credentials and nondefault ports, resolves and pins an allowed public IPv4 address and repeats validation across permitted redirects. Site and feed redirects stay within the registrable domain. Icon fetches can follow approved HTTPS redirects across domains. Tranco downloads reject redirects. Timeouts and input size limits bound the work.
- Feed parsing rejects DTD declarations and bounds nesting, entries and resolved URL lengths. Publisher content becomes plain text or normalized image data. The web app reads stored enrichment rather than fetching arbitrary destinations on behalf of requests.
- SQL filters use parameters. FTS terms are normalized and quoted. A2A and MCP limit body size, validate query input and check browser origins. The app sends CSP, HSTS, permissions, framing, referrer and MIME protections. The RSS reader and article pages retain a per-response nonce and strict dynamic scripts. The configured Umami origin can receive sanitized page views, including individual public article paths. Cloudflare Web Analytics runs separately at the edge. The default strict-origin referrer policy strips paths and query strings from same-origin beacon referrers. RSS pages suppress referrers entirely. Other pages permit inline scripts needed by the current Next.js build, the configured Umami host and the Cloudflare analytics beacon paths for the production CSBuddy origin. [Next.js configuration](../web/next.config.ts) · [Shared destination validation](../shared/public-destination.ts) · [Security policy](../SECURITY.md)

## Deployment, observability and recovery

```mermaid
flowchart TD
    Push["Push to main"] --> CI["GitHub Actions"]
    Push --> Coolify["Coolify webhook"]
    CI --> Quality["Quality checks"]
    CI --> Smoke["Production Compose smoke test"]
    Coolify --> Images["Backend Compose images"]
    Coolify --> Web["Dockerfile · rolling replacement"]
    Web --> App["app · HTTPS proxy target"]
    CI --> Probe["Public deployment probes"]
    Images --> Worker["worker"]
    Images --> Bots["discord and telegram"]
    Images --> Init["connections-init"]
    Init -->|provisions| Auth["connections-auth"]
    Init -->|provisions| Hooks["webhooks"]
    Init -->|provisions| Sender["connections-delivery"]
    Worker -->|writes| Storage["storage"]
    Storage -->|read only| App
    Storage -->|read only| Bots
    Storage -->|read only| Hooks
    App -->|management · 4321| Auth
    Auth -->|signed requests| Hooks
    App -->|feeds · 4318| Hooks
    Hooks -->|signed jobs · 4320| Sender
    App -->|sync · 4322| Relay["vault-sync"]
```

Production separates the [rolling web image](../Dockerfile) from the [backend stack](../compose.backend.yaml). They share the dedicated `csbuddy-web` network and the existing storage on one VPS. [Local Compose](../compose.yaml) runs the whole stack together. Only the worker writes to it. Only the offline initializer mounts legacy `connections`. The app listens on port 3000 inside the deployment. The build defaults to `https://csbuddy.dev` as the canonical origin. Build arguments cover the public origin, public Discord application ID, Telegram channel, Umami and build concurrency. Only the individual publishers receive their bot tokens at runtime. Runtime settings cover the shared storage path and worker concurrency. The production webhook can deploy in parallel with GitHub Actions. CI verifies the revision independently of Coolify.

The app checks catalog search and, in production, a readable RSS snapshot. Local installs can start without a publication. The worker health check expects a published feed and fresh RSS and metadata heartbeats. The RSS and metadata loops clear their previous heartbeats at startup. `/worker.json` returns 503 while readiness is incomplete. `/stats` exposes aggregate counters and job activity from the same database. The worker retains up to 1,440 recorded active batches per loop. Catalog rank publications retain recent active and historical versions for browsers already browsing results. Healthy loops can still have individual failed publishers or an older publication when the feed is unchanged.

Back up each database and store its matching keys separately. Take a consistent online SQLite backup before changing the schema and verify integrity and foreign keys. Recover an incompatible schema with matching images and verified backups while the services are stopped. Build artifacts can be rebuilt from Git. Browser preferences are outside the server backup. The [deployment runbook](maintenance.md#deployment-checks-and-recovery) covers the commands and checks.

## Verification and performance

| Check | What it exercises |
| --- | --- |
| `bun run validate` and `bun run lint` | Editorial schema and consistency, TypeScript, application lint and Markdown lint |
| `bun run check:search` and `bun run check:ranking` | Catalog normalization, blended ranking, editorial fallback, filters and suggestions |
| `bun run check:profile` and `bun run check:profile-ui` | Backup compatibility, recovery, manual link entry, privacy, keyboard controls, collections and the offline reader |
| `bun run check:preview-ui` | Inline publisher text, browser requests, conditional responses and versioned SVGs against the offline server fixture |
| `bun run check:rss` and `bun run check:previews` | Feed parsing, scheduling, persistence, migrations, preview parsing, image handling and fetch restrictions |
| `bun run check:site`, `bun run check:pagination`, `bun run check:agents` and `bun run check:api` | Production routes, metadata, full-text queries, cursor traversal, catalog discovery, A2A, WebMCP and remote MCP |
| `bun run check:telegram` and `bun run check:discord` | Offline publisher checks for grouping, settings, reports and delivery state |
| `bun run check:connections` and `bun run check:security` | Hosted delivery and recovery, isolated keys, migration and vault protocol |
| `bun run build:connections` then `bun run check:private` | Compiled local client, manager and sync relay |
| `bun run check:compose` | Cold start, RSS publication, private feed persistence across a webhook restart and reads during a worker restart |
| `bun run check:scrolling`, `bun run check:rss-ui` and `bun run check:loading-ui` | Browser navigation, focus, result windows, filter and view persistence, responsive layouts and loading states |
| `bun run benchmark`, `bun run benchmark:catalog` and `bun run benchmark:runtime` | Browser scenarios, compiled catalog load and SQLite-backed runtime route costs |

The [Quality and Production smoke jobs](../.github/workflows/ci.yml) use an offline fixture and simulated publishers for repeatability. The [overlap workflow](../.github/workflows/open-pr-overlap.yml) checks for colliding topic edits and duplicate submissions across open pull requests. It reads GitHub data without running pull request code.

The main performance boundaries are the compiled catalog, small paginated payloads, bounded virtual windows, cached enrichment and versioned RSS snapshots. Preserve those boundaries when adding a new route, facet or worker job. See the [benchmark workflow](maintenance.md#performance-benchmarks) for repeatable comparisons.

## Local RSS Connections

The drawer links to the [RSS Connections guide](rss-connections.md), rendered at `/docs/rss-connections` from the same Markdown file.

Follow [local setup](rss-connections.md#run-locally) for a temporary RSS fixture. Without `CONNECTIONS_FIXTURE=1`, the launcher starts a live RSS loop. Both modes start Next.js on port 3010, the matching engine on 4318 and an in-memory receiver on 4319. The gateway, credential service and sync relay use ports 4321, 4320 and 4322. All listeners bind to loopback. Use **RSS → Connections → New connection → Continue with Hosted → Use local receiver**. Pick filters and a schedule, review the body and create the connection. Copy the six-digit code from [the local inbox](http://127.0.0.1:4319/inbox) within ten minutes. Select **Test webhook** and refresh the inbox. The receiver holds the last ten requests until the process stops.

The reader shows the panel when `WEBHOOK_SERVICE` is set. Management requests also require `CONNECTIONS_AUTH_SERVICE`. The app returns HTTP 503 for management requests if the gateway is absent or unreachable. The service accepts public HTTPS destinations on port 443. Only `CSBUDDY_DEMO=1` enables the exact local receiver URL. The RSS worker writes URL-deduplicated events in the publication transaction. The service consumes those events by sequence, skips discoveries during a pause and retains queued deliveries. Digest templates can use `{{articles}}` for the entire array. Singular variables refer to the first article. For new articles, interval timers start with the first pending match. The delivery ID is stable across retries. Optional HMAC signatures use SHA-256 over the request body in `X-CSBuddy-Signature`. Run `bun run check:connections` for the offline delivery check.

[Most Read connections](rss-connections.md#most-read) share the [reader ranking](../shared/rss/ranking.ts) over 24 hours or seven days. The Hosted engine opens the app’s counter volume read-only and caches each ranking for 30 seconds. Private fetches public ranking pages and applies filters locally. Ranked webhooks use a persistent timer in `wakeups` and skip discovery routing. Scheduled digests can repeat top articles across periods. Instant uses the keyed URL history to suppress repeats. Personal feeds apply the same filters before taking the configured top results.

Hosted browser management uses an HttpOnly session and CSRF token. The gateway signs engine requests and the engine signs delivery operations. Both boundaries enforce path, nonce and expiry. HPKE seals browser destination fields to the delivery service. The v1 bearer API also accepts plaintext credentials over HTTPS for compatibility. End-to-end encryption applies to the [Private client](private-connections.md) and its optional vault sync.

For a local Compose installation, use `docker compose up -d --build`. The default stack includes the internal delivery service with its own writable volume and read-only access to RSS data. The in-memory test receiver is exclusive to `bun run dev:connections`.

### Drafts and transfers

The editor sends draft tests through the same destination validation and HTTP sender as ordinary deliveries. New routing requires a code. A short-lived in-memory entry binds the challenge to a digest of connection ID, provider, URL, method, headers and routing fields. The service checks the binding again on save. Test sends consume rate limits and bypass the retry queue. Restarting the process clears draft proofs.

The browser validates recovery files and checks each key via the management API. Forgetting removes the current session grant and any local key. Public recipe links use an allowlist in [connection-transfer.ts](../shared/connection-transfer.ts) on both export and import. Recipients start from an unconnected draft.

### Production operations

Use one webhook service replica per connections volume. Compose exposes the UI through the app and keeps port 4318 internal. Set `NEXT_PUBLIC_SITE_URL` to the public origin. Leave demo mode off. The internal `/health` check requires a recent processing heartbeat. Follow the [backup procedure](maintenance.md#deployment-checks-and-recovery) for the databases and matching keys. Startup rejects a missing key for an existing database. Redact `/feeds/*` paths in proxy logs because the URL grants read access.

Anonymous creation has global hourly budgets of 120 personal feeds and 60 webhook verification attempts. Verification also limits each hostname to 20 and each destination to five attempts per hour. A destination supports up to ten connections. To enforce 15 creation or recovery requests per client per hour, set `CSBUDDY_CLIENT_IP_HEADER` to a single IP header that the trusted reverse proxy always overwrites. Missing or malformed values then fail closed. The default empty setting uses the service-wide and destination limits.

The worker publishes URL-deduplicated events. A single durable cursor tracks both sequence and the last processed connection in a large event. The matcher selects candidates by source, topic or the unrestricted group, then evaluates remaining predicates. Each transaction processes at most 50 events and 500 candidates. The progress marker and matched articles commit together. Scheduled work uses an indexed wakeup table. Four delivery slots preserve one in-flight request per connection. Rate-limited jobs defer to the current quota reset. Restarting requeues interrupted requests with the same delivery ID.

Standalone personal feeds bypass webhook routing. Each subscription has a read token stored encrypted with a separate digest for lookup. Reads check status and token before consulting an in-memory cache bounded to 128 selections. A change in publication or configuration invalidates the cached selection. Read links support RSS 2.0, Atom and JSON Feed 1.1.

Run `bun run benchmark:connections` to compare 100, 1,000 and 10,000 connections on local SQLite. It measures idle matching, 100 articles spread across 100 topics and a single article matching every connection. Measurements exclude network delivery. The Compose smoke check creates a private feed, restarts the service and checks link persistence and revocation.

### Connection lifecycle

The delivery service checks deadlines on startup and once a minute. Deleting a connection also removes its queued articles and delivery history. The management panel displays the next removal time in the browser’s local time.

| State | Retention |
| --- | --- |
| Pending verification | 24 hours from creation or destination change. Resending the ten-minute verification code keeps the original deadline. |
| Delivery failing | Removal requires 20 consecutive failed attempts and 30 days from their first failure. Success resets both conditions. Twenty consecutive failed HTTP attempts pause delivery. HTTP 401, 403, 404 and 410 pause it immediately. |
| Manually paused | 90 days from pause. Resuming clears this deadline. |
| Stopped by recipient | 90 days from unsubscribe. Pending work is cancelled. Saving and verifying the destination again starts a new subscription. |
| Healthy | No deadline, including periods with no matching articles. |

Existing paused records have no reliable pause date and receive 90 days from migration. Resuming clears the old failure window. An early pause below the threshold has no failure-based removal date.

The Connections editor and delivery worker share preset rendering and validation in `shared/payloads.ts`. Existing connections without a preset use the template renderer. The worker splits per-article requests before rendering, then splits oversized chat digests and enforces per-endpoint Slack pacing. Encrypted queue entries retain the rendered body, format and generated ntfy headers for retries. Legacy string entries remain readable. Thread and forum changes require a new challenge.

The Connections editor maps app-specific settings to webhook URLs, headers and editable templates. Gotify uses an application key header. Make uses its API key header. n8n and ntfy support bearer tokens. The service adds ntfy priority and tags and accounts for unsubscribe text when splitting Discord and ntfy digests. App changes require fresh verification even when the URL stays the same.

Telegram connections use the bot’s encrypted `sendMessage` endpoint and a verified chat ID and optional forum topic. The editor and worker share a Telegram message renderer that uses UTF-16 entity offsets. Queued deliveries share a bot and chat rate limit across topics. The service overrides any template-supplied `chat_id`, requires fresh verification after a chat or topic change and splits long digests before dispatch. Telegram recovery uses the private management link or backup only. A public channel never receives a recovery code or a stop link in message text.

**Recover with webhook** requires explicit prior opt-in and the original destination URL. The service sends a separate one-time code to each matching active or paused connection using the stored destination settings. Submit the URL and code within ten minutes to replace the management key. Previous keys and backups for this connection then expire. Both steps use `POST /api/v1/rss/connections/recover` with `url` and an optional `code`.

Each delivery includes a stop-only link in `X-CSBuddy-Unsubscribe` and `List-Unsubscribe`. The default Discord, Slack, Gotify and ntfy messages also show it in the body. Set `NEXT_PUBLIC_SITE_URL` to the reader origin on the webhook service. Opening the link shows a confirmation. Only the confirmed `POST /api/v1/rss/connections/{id}/unsubscribe` with its scoped token cancels future deliveries. An HTTP request already sent can still arrive.
