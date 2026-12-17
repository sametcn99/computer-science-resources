# CSBuddy web application

The Next.js app serves the resource archive, RSS reader and public APIs. It combines a compiled [editorial catalog](../data/README.md) with read-only access to the [worker](../worker/README.md) database.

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

## Where to make changes

- [app/page.tsx](app/page.tsx) serves the home page separately from the archive. [download.ts](download.ts) handles conditional requests and gzip for the two build-time downloads.
- [app/archive.tsx](app/archive.tsx) renders the archive. Numbered pages and grouped search share [source boundaries](../shared/source-runs.ts) so collapsed stacks count once within the 96-resource limit. The [catalog page](app/catalog-page.tsx) supplies the static list and the [filtered route](app/filtered/%5B...path%5D/page.tsx) handles private and sorted requests. [app/rss/](app/rss/) contains the reader and its browser state. [Article details](app/rss/post/%5Bid%5D/page.tsx) link to the credited catalog resource through View resource, following recorded URL moves. The publisher name still filters the feed. [RSS grid sizing](app/rss/grid-posts.ts) reserves the sponsor position without changing publication cursors. The Sources list has a sticky alphabetical index that follows the current search. Selecting a grouped topic in the feed reveals its subtopic buttons above the posts. The reader groups subtopic filters and single-subtopic views under their parent. Its built-in views and Connections recipes come from [RSS settings](../data/rss/README.md). [Resource moves](../data/resource-moves.json) supply redirects and saved URL migrations.
- [app/mark.tsx](app/mark.tsx) uses the site logo for CSBuddy announcements and publisher icons for external sources.
- [The sponsor page](app/sponsor/page.tsx) previews the shared [Resources spotlight](app/sponsor/resource-sponsor.tsx) and [RSS Feed card](app/rss/feed-sponsor.tsx). Check grid, list and compact layouts after editing them.
- [app/api/](app/api/) contains API handlers. See the [agent access guide](../docs/agent-access.md) for MCP, A2A and WebMCP.
- [scripts/build-catalog.ts](scripts/build-catalog.ts) builds the catalog and search index. [run-next.sh](run-next.sh) resolves storage paths and compiles [tailwind.css](tailwind.css).

Use `bun run build` for a validated production build and `bun run start` to serve it.

[Policy navigation](app/editorial/policy.tsx) links publishers, [CSBuddyBot](app/bot/page.tsx), copyright, privacy and terms from the footer. The reader credits feed authors and labels publisher excerpts. [URL inspection](app/bot/check.ts) matches catalog pages and connected feeds, then refreshes worker rules for the checked host and any unambiguous connected feed via the internal inspection network. [Feed results](app/bot/discovery.tsx) separate subscription pages, page access, individual feed permissions and XML or JSON verification. A suggestion can include a selected verified feed. [Bot tools](app/bot/tools.tsx) generate rules. [Signature verification](app/bot/verify.tsx) runs in the browser using the [public key set](app/bot/keys.json/route.ts). [Live activity](app/bot/activity.tsx) polls every 15 seconds while visible, supports pausing and respects reduced motion. [Crawler status](app/bot/status.json/route.ts) shares the verification method and aggregate totals. The source access snapshot counts distinct catalog URLs with unexpired rules for the mapped feed or discovery page. It excludes unknown policies, redirect hops and preview checks. Both endpoints are documented in [OpenAPI](app/openapi.json/feeds.ts). Run `bun run check:bot-ui` after building and `bun run check:api` against the test server. See [publisher controls](../docs/publisher-requests.md).
