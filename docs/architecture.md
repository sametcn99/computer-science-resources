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
    Browser["Browser"] --> Proxy["Coolify HTTPS proxy"]
    Agent["Crawler or AI agent"] --> Proxy
    Proxy --> Web
    Web --> Catalog["Compiled catalog and resource FTS5"]
    Worker --> Publishers["Publishers, icon providers, Tranco and OpenPageScore"]
    Worker -->|writes| Runtime["Persistent runtime SQLite"]
    Runtime -->|read-only mount| Web
    Browser --> Preferences["Local bookmarks, pins and reader settings"]
    Browser -->|explicit export and merge| Backup["Local JSON file"]
    Web --> Windows["In-process order, recommendation and facet caches"]
    Agents["MCP and WebMCP clients"] --> Web
```

| Layer | Responsibilities | Owning code |
| --- | --- | --- |
| Source catalog | Categories, topics, resource facts, editorial summaries, price and schema validation | [Catalog reader](../data/catalog.ts), [resource data](../data/resources), [schemas](../data/schemas) |
| Catalog analytics | Count unique pages, domains, categories, pricing and ranking coverage from Git | [Report generator](../scripts/catalog-analytics.ts), [catalog report](catalog-analytics.md) |
| Build | Construct the page map and search index, compile the catalog and produce the standalone web and worker images | [Catalog compiler](../web/scripts/build-catalog.ts), [Dockerfile](../Dockerfile) |
| Web application | HTML and JSON routes, search, RSS reads, recommendations, icons, agent discovery, A2A and MCP | [App Router](../web/app), [Next.js configuration](../web/next.config.ts) |
| Worker | RSS discovery and refresh, preview and favicon enrichment, ranking data refresh, versioned catalog ordering, scheduling and publication | [Worker entry point](../worker/main.ts), [RSS loop](../worker/rss/loop.ts), [metadata loop](../worker/metadata/loop.ts) |
| Persistent runtime storage | Feed data, two publication versions, runtime FTS5, enrichment and worker health | [Runtime schema](../worker/runtime.ts), [read connection](../shared/runtime/database.ts) |
| Browser | Resource bookmarks, article bookmarks, read history, RSS views and display preferences | [Catalog store](../web/app/store.ts), [RSS store](../web/app/rss/state.ts) |

The application uses TypeScript, Next.js App Router and React on Bun. Radix UI supplies accessible primitives, TanStack Virtual controls the resource window and Zustand persists browser preferences. SQLite access uses Bun's built-in driver. The Pages Router contains one handler for the precompressed RSS export.

## Repository layout

```text
web/             Next.js project, route handlers, UI, assets and the catalog compiler
worker/          Bun entry point, RSS and metadata loops, database writes and tests
shared/          Shared catalog, resource types, search primitives and SQLite readers
data/            Editorial JSON, ranking snapshots, schemas and catalog file loading
scripts/         Repository checks, benchmarks, import tools and Compose test fixtures
docs/            Architecture, maintenance, agent access and generated catalog analytics
```

The web and worker builds consume the editorial model and read contracts from `shared/`. Neither service imports the other service's implementation. The single root Bun lockfile and package manifest keep common versions and commands centralized. The Next.js launcher runs from `web/` while resolving the local storage and editorial input from the repository root. The two images use a common Dockerfile with separate build stages. Build outputs live in `web/.next` and `web/.search`. Local worker state stays in the existing root `.storage` directory.

## Catalog source and build

Git tracks one category file and a directory of topic files per category under `data/resources`. The reader discovers categories and topics from the filesystem and respects their editorial ordering. AJV schemas and application-level validation check fields, identifiers and summaries. An entry has a name, URL, short description, long summary and price. Optional search titles clarify ambiguous labels.

The [catalog model](../shared/catalog.ts) builds category, topic and price collections, navigation counts, the route map and compact card entries. It deduplicates identical URLs within each collection and interleaves topics on category pages. A detail page aggregates topic membership across the catalog. A plain HTTPS root URL uses the hostname as its slug. Other URLs use the hostname, a path stem when present and a digest of the original URL. Explicit aliases account for verified redirects. Route identity depends on the underlying URL.

[Optional popularity ranking](../shared/catalog-ranking.ts) combines the catalog sequence with Tranco popularity and OpenPageScore link authority. The catalog supplies up to 70 points on a logarithmic scale that gives the earliest editorial entries more separation. Tranco contributes up to 15 points on a logarithmic scale and OpenPageScore contributes up to 15 points from its published score. Missing external values contribute zero points. Equal totals follow the original catalog sequence. Global and category collections start with their own editorial sequences, and price filters inherit the unfiltered collection order.

Tranco matches the hostname first and falls back to the registered domain. OpenPageScore uses the registered domain. Both use the public suffix list with private suffixes when finding registered domains. Stack boundaries use consecutive matching source hostnames. The worker uses the checked-in provider snapshots at startup and publishes a complete order for each collection in runtime SQLite. It refreshes Tranco through the metadata loop and queries OpenPageScore weekly or when the catalog changes. A single transaction publishes all collection orders and advances their version pointer. The browser pins one version for a set of numbered pages or virtual windows. The static HTML, search index and no-worker fallback use the editorial order. Popular Picks continue to read Tranco from runtime metadata.

The [Catalog analytics workflow](../.github/workflows/catalog-analytics.yml) runs when `data/` changes on `main`. It regenerates [the catalog analytics report](catalog-analytics.md) from the same catalog and ranking inputs. The report counts each exact URL once globally, rolls pages up to their registered domain, and shows category, pricing and ranking coverage. The workflow commits the generated document if its content changes. The site footer links to that document. The [GitHub Sponsors workflow](../.github/workflows/github-sponsors.yml) separately mirrors active, public sponsorships for the footer.

```mermaid
flowchart TD
    JSON["Category and topic JSON"] --> Validate["Schema and editorial checks"]
    Validate --> Model["Ordered collections and stable resource identities"]
    Seeds["Versioned Tranco and OpenPageScore seeds"] --> Bundle
    Model --> Binary["web/.search/catalog.zst"]
    Model --> FTS["web/.search/resources.sqlite"]
    Binary --> Next["Next.js standalone build"]
    FTS --> Next
    JSON --> Sites["Editorial source inventory"]
    Sites --> Bundle["Worker image with worker.js"]
    Bundle --> Rank["Runtime SQLite catalog order publications"]
    Next --> Pages["Prerendered archive pages"]
    Next --> Detail["Resource pages generated on first request"]
    Preview["Runtime SQLite previews"] --> Detail
    Next --> Routes["Runtime route handlers"]
```

- `web/.search/catalog.zst` stores a Bun-compatible structured serialization compressed with Zstandard. It preserves maps and shared rows. The compiler round-trips the snapshot and compares it with its inputs.
- `web/.search/resources.sqlite` stores public card payloads, collection relationships, order and the FTS5 index. The catalog snapshot keeps long summaries available for detail and Markdown rendering. Resource cards and search response payloads use short descriptions.
- `sites.input` is compiled directly from the editorial catalog and contains a compact inventory of URLs and names for the worker. RSS candidates also carry a topic and may include a verified `feedUrl`. The worker image bundles this inventory, its entry point and the native image dependencies it needs.
- Production loads the generated catalog and opens its search database read-only. Development imports the editable source and builds the resource index in memory. A catalog change reaches production through the next build. Publisher requests occur later in the worker, so the catalog can build offline after dependencies are installed.

The compiler fingerprints the data, dependency versions and catalog and index code. It reuses both artifacts when their input fingerprint matches. Docker builds them in a separate cached stage and copies the pair into the Next.js build. CI restores the same pair from its catalog cache. The worker publishes live rankings independently and the browser upgrades the editorial fallback after hydration.

Compiled build files stay out of Git. The analytics report is tracked in Git. Build the catalog snapshot and search database together from the same input and Bun version. [Build script](../web/scripts/build-catalog.ts) · [Catalog loader](../web/app/catalog.ts) · [Worker catalog](../worker/catalog.ts)

## Web application and navigation

React components use Tailwind utility classes. Both `bun run dev` and the web production build compile the shared entry at [web/tailwind.css](../web/tailwind.css) into `web/.tailwind/` before Next.js starts. The dev command watches component sources and updates the generated stylesheet.

| Route | Purpose and rendering |
| --- | --- |
| `/` and `/resources/…` | All resources, category, topic, price and numbered collection routes. The build generates route parameters. Static HTML includes the initial cards, links and structured data. |
| `/resource/[slug]` | Editorial summary, price, topic memberships, publisher link and similar resources. The first request renders optional publisher text into the HTML from runtime SQLite. Next.js caches the page and revalidates it on demand after 300 seconds. |
| `/?saved=1` | All resources with the local Saved filter. The legacy `/saved` path redirects here. The URL holds only a filter flag and public query settings. |
| `/rss` | Dynamically renders the latest available publication and its first 24 articles. The reader handles article search, filters, views and later pages. |
| `/api/v1/…` | JSON catalog, detail, recommendation, RSS, sponsor and statistics endpoints. Resource and RSS reads share the validated browser-tool queries. |
| `/api-reference` | Standalone Scalar HTML with a monochrome theme and a self-hosted renderer. Loads the published OpenAPI document and sends requests to the current deployment. |
| `/about` | Project background, subject index and a filterable price table with its [JSON export](../web/app/about/coverage.json/route.ts). |
| `/sponsor` | Sponsorship options, example placements, GitHub Sponsors and contact details. Static HTML. |
| `/stats` | Worker status, queue information, counts and timings. The browser refreshes status every 30 seconds. |
| `/og/[id]` | On-demand Open Graph and Twitter PNG rendering for known content hashes. |
| `/robots.txt` and `/sitemap.xml` | Crawler policy and canonical discovery. |
| `/markdown/…`, `/llms.txt`, `/llms-full.txt`, `/.well-known/…`, `/openapi.json`, `/a2a` and `/mcp` | Alternate catalog formats and agent access. |

The [collection route](../web/app/[[...path]]/page.tsx) sends one page of cards and lightweight navigation data to the browser. With JavaScript enabled, [Archive](../web/app/archive.tsx) provides search, sorting, price filtering, grid and list display and an optional virtualized list. Numbered links stay in the HTML after hydration. The first page of long collections also links to every tenth page. The page jump uses the same navigation as the numbered links so filtered results keep their query and sort order. [Navigation](../web/app/navigation.tsx) handles internal transitions and delayed loading placeholders. It records the visible resource before leaving a virtualized archive so back navigation can restore a content anchor.

Resources within an active virtual window trigger page requests as needed. The browser retains a small cache of fetched pages and mounts only the nearby rows plus any row needed for focus. For stacked results, the catalog returns consecutive source runs as start positions and lengths in the selected sort order. Row positions are independent of page-cache eviction. A pending page displays placeholders only for its missing slots. Pressing `End` jumps to the final rows and requests their pages. Editable controls keep native key handling. [Virtualized list](../web/app/virtual-results.tsx)

Related resources are ranked using topic overlap, category, text signals and price. The list avoids repeating the current publisher and returns results in groups of six. Popular picks use an editorial fallback in the compiled catalog. First-page price filters keep the sponsored preview visible and display picks from the selected price tier when available. When a collection render has access to runtime ranks, it can incorporate Tranco and source diversity. Because collection routes are prerendered, a database write does not invalidate published HTML. [Recommendations](../web/app/recommendations.ts) · [Popular picks](../shared/popular.ts)

Canonical paths, metadata, JSON-LD, navigation labels and social card descriptors derive from the catalog. Social cards use local fonts, category graphics and cached icons where available. The production app keeps Next.js ISR output in memory because its root filesystem is read-only. [SEO](../web/app/seo.ts) · [Social cards](../web/app/social.ts)

## Search contracts

| Endpoint | Role |
| --- | --- |
| `/collection-search.json` | Resource search by collection, query, price and order. Returns the matching total and effective page. Flat pages contain up to 24 cards. Stacked pages contain up to 24 visible slots and include complete source groups. `mode=ranking` returns the active publication and `rank` pins it for the selected result set. |
| `/suggestions.json` | Up to five ranked catalog matches for quick suggestions. |
| `/related.json` | Additional similar resources for a resource slug, six at a time. |
| `/rss/search.json` | RSS full-text search, source and topic filters, date cutoff, sorting and versioned cursor pagination. Also serves initial publication data, source facets, public keys and selections by ID. |
| `/rss/meta.json` | Current RSS version, count and update time. The HTTP response has a 60-second public cache lifetime. |
| `/rss/posts.json` | Full public RSS JSON export for bulk consumers. Supports gzip and ETag validation. |
| `/preview.json` and `/site-icon/[host]` | Compatibility endpoint for publisher metadata and a separate publisher icon endpoint. Detail pages read SQLite directly. |
| `/worker.json` | Aggregate worker status, including runtime schema version, queue summaries and loop heartbeats. |

Resource search uses normalized, quoted FTS5 expressions with short technology terms, aliases and prefix matching. Collection membership limits scope. Exact URL and normalized-name matches are boosted ahead of weighted BM25. The default browser order uses the pinned worker publication when available and the editorial order otherwise. Text matches use the active catalog order to break ties. Name sorting and price selection use the same server-paginated endpoint. [Search normalization](../shared/search.ts) · [Catalog queries](../web/app/search-db/catalog.ts) · [FTS expressions](../web/app/search-db/common.ts)

RSS search covers article titles, publisher names, topics and summaries. A cursor carries a position within a publication and sort order. The browser sends the returned `version` and `next` using the same filters. A null cursor marks the end. If the version has expired, HTTP 409 tells the reader to restart from the newest publication. The date filter sends an absolute UTC `since` cutoff for the active selection, which remains stable while paging. Its comparison excludes undated posts. Repeat `topic` or `source` to select multiple values. Selections within one facet use OR. Different facets and text search combine with AND. [RSS search](../web/app/rss/search.json/route.ts) · [Reader requests](../web/app/rss/use-feed.ts)

Public numbered pages use the same editorial slice for cards, metadata and structured data. Stacking only combines adjacent cards within that slice. Popularity (`?sort=3`), searches and personal lists opt into live ordering. The browser shares a 60-second ranking lookup and pins the result for each archive. A 409 triggers a single new lookup. The server rechecks publication membership on cache hits. Only unfiltered root pages use the two-order [page boundary index](../web/app/search-db/windows.ts). The first request materializes the authoritative ID and URL order. Subsequent requests look up only the visible IDs. `rank=latest` returns the chosen hash in `X-Catalog-Rank` or `editorial` when no publication exists. `Server-Timing` reports hit, miss or bypass. Recommendation results use a separate 128-entry LRU for the first 13 candidates.

The dynamic reader sends the default 24 posts and only the extra rows needed to finish the first 24 source groups, up to 96 articles total. Larger groups use the regular complete-group endpoint. The initial reader gets a publisher count. The full picker loads on demand. Topic counts and publishers are cached for at most two validated publications. An open, visible reader polls metadata once per minute and offers an explicit refresh. Unread filtering reuses available rows from the same publication, fetches missing IDs in batches of 24 with at most two requests at a time and assembles in public order before committing the window.

Resource bookmarks, RSS unread filtering and bulk read actions can request public IDs and URLs through `mode=keys`. The browser matches public identities to local state and can ask for the next batch using `pick`. Saved feeds use locally stored article copies, so a saved article remains available after it leaves the active publication. [Resource page loader](../web/app/load-resource-rows.ts) · [RSS reader](../web/app/rss/reader.tsx)

## RSS and enrichment worker

One Bun process starts independent RSS and metadata loops. Each loop opens a connection to the same SQLite file. On startup the worker reconciles the queues with the built inventory, keeps data for active sources and removes orphaned sources and jobs. The worker can also reconcile the inventory with `--init` without fetching publishers. RSS discovery covers every category and prefers the **Articles & Research** listing for a repeated URL. The Hacker News front page, New, Ask, Show and Jobs have pinned feeds. Other Hacker News pages remain catalog links because they advertise the same front page feed.

```mermaid
flowchart LR
    Sites["Worker source inventory with optional feed URLs"] --> RSS["RSS loop"]
    Sites --> Meta["Metadata loop"]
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

### RSS discovery and refresh

1. Each cycle selects up to 100 due feeds and one discovery candidate per hostname, up to twice the configured concurrency (16 by default, capped at 32). Jobs for a hostname run sequentially. The worker waits five seconds between batches while work remains due and one minute otherwise.
2. A verified `feedUrl` enters the refresh queue immediately. For other resources, discovery recognizes direct XML feeds and checks the first 512 KiB of HTML for same-domain links. Preview jobs queue feed hints in SQLite. Discovery checks hints, HTTP Link headers, HTML alternatives and labeled anchors. A standalone homepage can lead to one linked publication archive. Common paths rotate across attempts and stay scoped to the collection on shared hosts. The worker reuses verified mappings and accepts new feeds only after parsing dated entries.
3. It downloads feeds with ETag and Last-Modified validators where available. Parsing removes markup from display text and validates article URLs. Legacy HTTP permalinks on the feed host are upgraded to HTTPS. When multiple pages advertise one feed, the explicitly mapped source gets credit. A publisher’s own entry takes precedence over a duplicate Hacker News link. It retains up to 20 entries per feed with a publication date in the last 30 days. Conditional responses avoid reparsing.
4. Successful feeds receive a new interval based on publication cadence and age, from 10 minutes to one day. Failures retain cached articles, use increasing retry delays and respect a longer `Retry-After`. Unmatched sources retry after six hours, one day, three days and then weekly. Transient network failures use the shorter feed retry schedule.
5. When content changes or a post expires, it trims cached feeds, deduplicates posts by article URL, orders by publication time, hashes the JSON and atomically publishes the manifest, positions, search rows, source facets and gzip export. An unchanged hash leaves the current version intact.

[Feed parser and discovery](../worker/rss/feeds.ts) · [Scheduling and publication](../worker/rss/store.ts) · [Hostname scheduling](../worker/rss/hosts.ts)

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
```

| Store | Contents and lifecycle |
| --- | --- |
| `web/.search/resources.sqlite` | Read-only image artifact with `items`, `collections`, `membership` and resource FTS5 `terms`. Rebuilt from Git. |
| `web/.search/catalog.zst` | Read-only image artifact with ordered collections, routes, navigation, editorial descriptions and indexes used by page renderers. |
| `/storage/csbuddy.sqlite` | Mutable runtime database. Stores the discovered feed mapping, retained feed posts, published exports, article search, website enrichment and worker state. Survives image replacement. |
| `cs-resources` | Browser storage for resource URLs, up to 150 recent card copies, three explicit public pins and layout preferences. |
| `cs-resources-rss` | Browser storage for saved article copies, read URLs, display choice, infinite-scroll preference and user-created RSS views. |

The runtime database uses WAL mode and foreign keys. The web container has a read-only volume mount and its connection also enforces `query_only`. The worker owns the writes and the SQLite side files. Keep the main file, WAL and shared-memory files on the same local volume. Ordered migrations run through `PRAGMA user_version` within an immediate transaction. The version-1 migration adopts unversioned volumes, checks foreign keys and checks that existing article IDs have search rows. A failed migration rolls back. A runtime binary rejects versions it does not support. [Schema and migrations](../worker/runtime.ts) · [Read-only runtime connection](../shared/runtime/database.ts)

A single saved resource can render from the browser for 24 hours when its catalog ID matches. Legacy URL-only saves, stale copies, multi-item ordering and text filters use the public identity index. A missing match leaves the bookmark intact. Saved exports contain bookmark URLs and saved RSS posts. They exclude read history, pins and display settings. Import validates the backup and merges only new URLs after preview. Undo for bulk read changes affects only previously unread matches.

CSBuddy has no account database. Resource bookmarks and RSS read history stay in the browser. The RSS filter state can be shared as a URL with search text, topic and source selections, relative date range, sort and the selected tab. Applying a view reconstructs the controls, while the recipient's own storage determines what is unread or saved. Saved-view names stay local. The Views panel includes nine presets covering daily unread posts, engineering, research, Hacker News, technical articles, security and machine learning. Users can name, reopen and delete saved combinations. The filter panel stages changes before applying them and lists every publisher in the active RSS publication. The filter strip shows each topic once and keeps only active filters visible on narrow screens. The navigation drawer, RSS panels and agent card use entry and exit animations and honor reduced-motion preferences. [Filter state and presets](../web/app/rss/filters.ts) · [Filter controls](../web/app/rss/filter-controls.tsx)

## Agent and crawler interfaces

The public `/agents` guide documents connection options, browser tools, prompts and workflows. Both agent dialogs link to their corresponding guide section. The guide, sponsorship and about pages serve WebP covers in their initial HTML. Cover entrance animations respect reduced-motion preferences.

All catalog representations use the same editorial source and search index. [The request proxy](../web/proxy.ts) serves Markdown for matching archive and resource routes when the client prefers `text/markdown`. HTML and Markdown share the same collection and detail identities. The site advertises discovery links and exposes these surfaces.

- `/llms.txt` outlines the archive and lists search entry points. `/llms-full.txt` enumerates distinct resources with short descriptions and links.
- `/.well-known/search?q=…` returns up to 20 ranked Markdown results. `/openapi.json` describes the public catalog, RSS, project, export and agent operations. The API catalog links to the specification and standalone Scalar explorer.
- The A2A Agent Card at `/.well-known/agent-card.json` declares a A2A 1.0 interface using JSON-RPC 2.0 at `/a2a`. A `SendMessage` call with text search terms returns a direct response from the same full-text query used by Markdown and MCP. DNS-AID uses `_index._agents.csbuddy.dev` as the discovery entry point. [Agent access guide](agent-access.md)
- Remote MCP shares the eight structured tools and also returns Markdown through `search_resources`. Immutable tool schemas are shared across requests. Each request has its own server and transport. The MCP server card, agent skill index and checksum, ARD and AI catalog documents help clients discover the service.
- `/mcp` exposes one stateless, public Streamable HTTP tool named `search_resources`. It validates a query and uses the same search function as the public Markdown endpoint.
- The search form exposes `search_resources` declaratively where catalog search is available. The root layout registers eight structured WebMCP tools for category discovery, filtered catalog browsing, single and batch profiles, recommendations, RSS source discovery, facets and post search. Browsers with WebMCP load the tool definitions from `GET /api/webmcp`. The browser sends bounded, validated arguments to `POST /api/webmcp`. The handler uses the compiled catalog, its SQLite search index and the same runtime RSS query as the reader. The tools read public data without cookies or access to browser storage. [Tool definitions](../web/app/webmcp/schema.ts) · [Agent access guide](agent-access.md)
- The sidebar's agent card copies the public URL or a sample prompt.

## Security boundaries

- The HTTPS proxy exposes the app. The worker has no public domain or published host port. Docker runs both services as the unprivileged `bun` user with read-only root filesystems, all capabilities dropped and privilege escalation disabled. Temporary storage, CPU, memory, PIDs and log rotation are bounded per service. The worker has a dedicated discovery network in Compose. Coolify can also attach services to its project network.
- The worker downloader requires HTTPS, rejects credentials and nondefault ports, resolves and pins an allowed public IPv4 address and repeats validation across permitted redirects. Site and feed redirects stay within the registrable domain. Icon fetches can follow approved HTTPS redirects across domains. Tranco downloads reject redirects. Timeouts and input size limits bound the work.
- Feed parsing rejects DTD declarations and bounds nesting, entries and resolved URL lengths. Publisher content becomes plain text or normalized image data. The web app reads stored enrichment rather than fetching arbitrary destinations on behalf of requests.
- SQL filters use parameters. FTS terms are normalized and quoted. A2A and MCP limit body size, validate query input and check browser origins. The app sends CSP, HSTS, permissions, framing, referrer and MIME protections. The CSP permits inline scripts needed by the current Next.js build, the configured Umami host and the Cloudflare analytics beacon paths for the production CSBuddy origin. [Next.js configuration](../web/next.config.ts) · [Download validation](../worker/download.ts) · [Security policy](../SECURITY.md)

## Deployment, observability and recovery

```mermaid
flowchart TD
    Push["Push to main"] --> CI["GitHub Actions"]
    Push --> Coolify["Coolify webhook"]
    CI --> Quality["Quality checks"]
    CI --> Smoke["Production Compose smoke test"]
    Coolify --> Images["Build app and worker images"]
    Images --> App["App behind the HTTPS proxy"]
    Images --> Worker["Worker with no public route"]
    Worker -->|read and write| Storage["Existing storage volume"]
    Storage -->|read only| App
```

Coolify builds the repository's [Compose definition](../compose.yaml) on the VPS and attaches `storage` to the app and one worker replica. The app listens on port 3000 inside the deployment. The build defaults to `https://csbuddy.dev` as the canonical origin. Build arguments cover the public origin, Umami and build concurrency. Runtime settings cover the shared storage path and worker concurrency. The production webhook can deploy in parallel with GitHub Actions. CI verifies the revision independently of Coolify.

The app health check runs a real resource FTS query, so an empty RSS store can coexist with a healthy catalog. The worker health check expects a published feed and fresh RSS and metadata heartbeats. Each long-running loop clears its previous heartbeat at startup. `/worker.json` returns 503 while readiness is incomplete. `/stats` exposes aggregate counters and job activity from the same database. The worker retains up to 1,440 recorded active batches per loop. Catalog rank publications retain recent active and historical versions for browsers already browsing results. Healthy loops can still have individual failed publishers or an older publication when the feed is unchanged.

Treat the persistent SQLite file as the deployment state that requires backup. Take a consistent online SQLite backup before changing the schema and verify integrity and foreign keys. Recover an incompatible schema with the appropriate image pair and a verified backup while both services are stopped. Build artifacts can be rebuilt from Git. Browser preferences are outside the server backup. The [deployment runbook](maintenance.md#deployment-checks-and-recovery) covers the commands and checks.

## Verification and performance

| Check | What it exercises |
| --- | --- |
| `bun run validate` and `bun run lint` | Editorial schema and consistency, TypeScript, application lint and Markdown lint |
| `bun run check:search` and `bun run check:ranking` | Catalog normalization, blended ranking, editorial fallback, filters and suggestions |
| `bun run check:preview-ui` | Inline publisher text, browser requests, conditional responses and versioned SVGs against the offline server fixture |
| `bun run check:rss` and `bun run check:previews` | Feed parsing, scheduling, persistence, migrations, preview parsing, image handling and fetch restrictions |
| `bun run check:site`, `bun run check:pagination`, `bun run check:agents` and `bun run check:api` | Production routes, metadata, full-text queries, cursor traversal, catalog discovery, A2A, WebMCP and remote MCP |
| `bun run check:compose` | Production images on an empty volume, first RSS publication and continued web reads while the worker restarts |
| `bun run check:scrolling`, `bun run check:rss-ui` and `bun run check:loading-ui` | Browser navigation, focus, result windows, filter and view persistence, responsive layouts and loading states |
| `bun run benchmark`, `bun run benchmark:catalog` and `bun run benchmark:runtime` | Browser scenarios, compiled catalog load and SQLite-backed runtime route costs |

The [Quality and Production smoke jobs](../.github/workflows/ci.yml) use an offline fixture and simulated publishers for repeatability. The [overlap workflow](../.github/workflows/open-pr-overlap.yml) checks for colliding topic edits and duplicate submissions across open pull requests. It reads GitHub data without running pull request code.

The main performance boundaries are the compiled catalog, small paginated payloads, bounded virtual windows, cached enrichment and versioned RSS snapshots. Preserve those boundaries when adding a new route, facet or worker job. See the [benchmark workflow](maintenance.md#performance-benchmarks) for repeatable comparisons.
