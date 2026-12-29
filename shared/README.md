# Shared application code

These modules define data formats and behavior used across CSBuddy services. Keep them independent of service entry points. Check the importing environments before adding Bun or SQLite dependencies to code used in the browser.

[Catalog collections](catalog.ts) expose counts and canonical links for alternative prices. [Page revisions](page-revisions.ts) track these values on the first price page where the comparison appears.

## Find a shared contract

[Discovery](discovery.ts) shares query parsing, evidence rules and local matching. [Discovery indexes](discovery-index.ts) run in SQLite on the server. [Stories](rss/stories.ts) groups only matching originals or corroborated cross-posts. [Article identity](rss/links.ts) provides the common URL key for saved links and queue entries.

[public-destination.ts](public-destination.ts) validates HTTPS destinations and pins public IPv4 addresses for the crawler and webhook clients. It has no worker dependencies.

[inspection.ts](inspection.ts) validates public URLs and defines the worker response for the bot checker, including discovery status, individual feed permissions and XML or JSON verification. [robots.ts](robots.ts) shares the robots.txt parser and path matching between the worker and the current source coverage counter. [crawler.ts](crawler.ts) defines the User-Agent sent by the worker and displayed on the bot and publisher pages. [bot-signature.ts](bot-signature.ts) contains the RFC 9421 signature base and Web Crypto verifier. Private signing material stays in the worker.

[Catalog settings](../data/catalog-settings/) and [resource moves](../data/resource-moves.json) supply the editorial rules for shared catalog helpers.

[resource-slug.ts](resource-slug.ts) gives the catalog builder and redirect validator the same permanent URL rules. [catalog-facets.ts](catalog-facets.ts) joins the full editorial metadata on the server. The browser uses [resource-facets.ts](resource-facets.ts) and the labels supplied with each result.

[editorial-catalog.ts](editorial-catalog.ts) shares resource entries between a parent topic and its subtopics. The URL-keyed `detailMetadata` map keeps issue attribution and both product reviews (`productRelated` and `productRelatedFeed`) separate from search and card payloads. [catalog.ts](catalog.ts) creates separate paginated collections for each level. The [RSS topic helpers](rss/posts.ts) match a parent label, a qualified subject such as `Personal Blogs / Databases` or a [platform](../data/rss/views.json) such as `DEV.to` based on the publisher URL.

- [source-runs.ts](source-runs.ts) groups the ordered catalog before pagination. Static pages, indexed search and saved selections use the same visible positions. Stop at 24 groups or 96 resources and navigate by the returned page count. Continuous lists use full runs.
- [reading.ts](reading.ts) supplies permanent publisher article links for resource pages, Markdown and revision fingerprints.
- [runtime/](runtime/) reads worker state, page dates and catalog order. Schema changes belong in [worker/runtime.ts](../worker/runtime.ts).
- [rss/](rss/) contains article, link, ranking and publication helpers. Feed fetching and publishing live in [worker/rss/](../worker/rss/README.md).
- [rss/search-pages.ts](rss/search-pages.ts) reads active study guides and shares practice classification and public IndexNow key validation.
- [rss/ranking.ts](rss/ranking.ts) combines anonymous opens and active articles. [rss/snapshot.ts](rss/snapshot.ts) supplies ranked posts to Hosted, Private and Discord. [rss/schedule.ts](rss/schedule.ts) defines the Istanbul reporting hours for Discord and Telegram.
- [connection-schema.ts](connection-schema.ts), [destinations.ts](destinations.ts) and [payloads.ts](payloads.ts) support connection configuration and delivery.
- [vault-protocol.ts](vault-protocol.ts) defines operations shared by the [Private client](../connections/README.md) and [relay](../vault-sync/README.md).

Run checks from the repository root for the consumers you changed. Start with `bun run check:rss` for publication changes or `bun run check:connections` for delivery changes.

[RSS rights](rss/rights.ts) compiles publisher settings, computes suppression fingerprints and projects display posts for external distribution.
