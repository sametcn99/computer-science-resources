# Background worker

[main.ts](main.ts) runs three tasks concurrently. [RSS ingestion](rss/README.md) publishes articles, [metadata refresh](metadata/README.md) updates site information and [catalog-ranking.ts](catalog-ranking.ts) computes catalog order.

[runtime.ts](runtime.ts) owns the SQLite schema and migrations. The worker writes to `CSBUDDY_STORAGE` (default `.storage`). Readers use [shared runtime helpers](../shared/runtime/database.ts). Use a separate directory for [test fixtures](tests/README.md). See [RSS settings](../data/rss/README.md) for live rule updates and Docker mounts.

The worker and webhook clients share [destination validation](../shared/public-destination.ts). Signing, pacing and rule retrieval stay in the worker. The web app uses the same [rule matcher](../shared/robots.ts) for current source coverage.

[Public downloads](download.ts) use the [shared CSBuddyBot User-Agent](../shared/crawler.ts) for feed checks, discovery, previews, icons and rank downloads. See [crawler controls](https://csbuddy.dev/bot#controls).

[Request signing](signing.ts) signs each outbound crawler GET after queueing, including each robots and redirect request. The signature uses the original URL before address pinning. See [key storage and rotation](../docs/maintenance.md) and [verification](../docs/publisher-requests.md#verify-csbuddybot-requests).

[Robots rules](robots.ts) apply to every public download and redirect target. The worker reads up to 512 KiB from each origin’s `/robots.txt` with a four-second per-request network timeout and a 20-second overall budget and up to five validated HTTPS redirects. A 204, 404 or 410 permits access. Other unsuccessful responses, timeouts and oversized files stop the download. The bounded in-memory cache shares concurrent lookups, keeps rules for one hour and caches errors for five minutes. The regular job schedule determines when a task retries.

[Request pacing](pacing.ts) serializes requests per hostname across the worker through body completion or cancellation. Starts are spaced by at least two seconds or the longer Crawl-delay, plus 0–250 ms jitter. Successful feed and metadata schedules add up to 15 seconds. Long waits defer work. Retry-After accepts HTTP dates and seconds. A 429 without a usable delay pauses the host for 15 minutes. Only the combined worker owns the in-process queue. Do not overlap manual crawls with it.

[Interactive checks](inspector.ts) start with a signed, paced public HTTPS `/robots.txt` lookup. [Feed discovery](inspect-feeds.ts) checks up to eight advertised links on the same registrable domain, including HTTP Link headers. It follows one level of subscription pages and reports them separately from feed documents. With no advertised feeds it may follow one archive and try up to five common paths including `/feed.json`. A search allows six content requests including redirects, three hosts and a 20-second budget. Each hop requires permission. Only verified guesses are listed. The private service permits 60 checks per minute, three concurrent lookups and one per host. It shares concurrent checks and reuses results for one minute. For registered hosts a successful lookup updates the worker cache, persisted policy, crawl delay and excerpt preference. A confirmed change from blocked to allowed advances feeds whose last error was a robots denial. Other retries keep their schedules. Unlisted hosts use an isolated result. Failed checks leave the last confirmed policy intact. It never registers a submitted page for crawling.

[State](crawler-state.ts) persists deadlines, parsed rules, publisher excerpt restrictions and daily totals. Rules are valid for an hour. Expired entries and totals older than 30 UTC days are swept on startup and periodically during use. [Publisher settings](../docs/publisher-requests.md) can only narrow rights. Run `bun run audit:crawler` to evaluate local coverage without network requests.

The RSS loop also maintains [search visibility and optional IndexNow notifications](../docs/maintenance.md#rss-search-visibility). The worker requires schema 13. Opening the database backfills [advanced search and story grouping](rss/discovery.ts) for retained publications. Rebuild the web catalog and keep a consistent pre-migration backup.

## Run from the repository root

- `bun worker/main.ts --init` initializes storage and reconciles queues without polling publishers.
- `bun run worker` runs continuously and contacts external sources.
- `bun worker/main.ts --health` checks worker heartbeats and RSS publication. Use it while the worker is running.

See [maintenance](../docs/maintenance.md) for deployment and recovery.

Use [the removal command](rss/remove.ts) for [publisher requests](../docs/publisher-requests.md). The bundled worker image provides `bun rss-remove.js` and shares the worker volume.
