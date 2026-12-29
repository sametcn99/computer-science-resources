# RSS ingestion and publication

[loop.ts](loop.ts) opens the store with sources from [the worker catalog](../catalog.ts), polls due feeds and publishes when data changes or the current publication expires.

The worker copies catalog subtopics into `source.subtopic` on articles and new resource announcements. Publisher overrides retain this field only when the parent topic stays the same. Rebuild the worker inventory and republish after changing the catalog. Earlier saved posts and historical events without a subtopic still match their parent filter. When an author and a pinned aggregator publish the same article, the worker keeps the author’s source and subject.

Keep source-specific settings in [data/rss](../../data/rss/README.md). [rules.ts](rules.ts) checks for changes before each polling batch. [The loader](../../data/rss-config.ts) validates and indexes the files before the store applies them.

[Search eligibility](search-pages.ts) runs in the publication transaction and uses the worker catalog for study matches. [IndexNow](indexnow.ts) sends changed URLs in watch mode only with the public proof configured. Read the [setup and verification guide](../../docs/maintenance.md#rss-search-visibility).

[Discovery](discovery.ts) maintains dates, facets, permitted text and story evidence in the same publication transaction. Rebuild memberships per slot even when articles are reused. These derived rows follow the existing removal and expiry rules. [Story matching](../../shared/rss/stories.ts) has no effect on feeds or deliveries. Run `bun run check:discovery` after changing these rules.

## Trace a missing article

1. Check the [robots policy](../robots.ts) on both the source and feed hosts. Check [feeds.ts](feeds.ts) for RSS, Atom and JSON Feed 1.0/1.1 discovery and parsing. Discovery follows one level of subscription links within the existing probe budget. All formats use the same URL, date, attribution and editorial filters. Inspect [quality.ts](quality.ts) for section rules and summary cleanup. [indexes.ts](indexes.ts) reads dated article indexes and section links. [posts.ts](posts.ts) applies [publisher attribution](publishers.ts) and deduplicates entries before [permalinks.ts](permalinks.ts) assigns article IDs.
2. Check [store.ts](store.ts) for polling, retention and publication decisions. [announcements.ts](announcements.ts) handles CSBuddy catalog announcements.
3. Compare the resulting [publication](../../shared/rss/publication.ts) with what the [web reader](../../web/app/rss/) displays.

From the repository root, run `bun run check:rss` for regression checks. To poll one batch against live sources, run `bun run refresh:rss`. This writes to the configured worker store. Use the [fixture](../tests/README.md) for offline reader testing.

[rights.ts](rights.ts) merges host-specific excerpt opt-outs with editorial settings and reconciles current and historical entries. [remove.ts](remove.ts) previews or applies persistent RSS suppressions. See [operator steps](../../docs/publisher-requests.md) before changing a live store.
