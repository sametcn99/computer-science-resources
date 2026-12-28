# RSS settings

Edit the JSON files in this directory to change publisher behavior. Every file links to a [Draft 7 JSON schema](../schemas/rss/) for editor completion and diagnostics.

| File | What to change | Applied by |
| --- | --- | --- |
| [sources.json](sources.json) | Pinned feeds, catalog-only URLs, blocked endpoints, aggregator topics and HTML indexes | Worker |
| [publishers.json](publishers.json) | Display name, URL and topic for articles from a shared site | Worker |
| [rights.json](rights.json) | Excerpt limits, redistribution and exclusions by hostname | Worker and delivery services |
| [filters.json](filters.json) | Article exclusions, section selection, language checks and source restrictions | Worker |
| [normalization.json](normalization.json) | Revision links, duplicate identities, summary cleanup, tags and discussions | Worker |
| [views.json](views.json) | Reader presets and filters | Web build |
| [recipes.json](recipes.json) | Connections templates that reference a view by its ID | Web build |

## Start with a report

Use the [RSS quality forms](../../docs/rss-quality.md#choose-a-report) to report a missing feed, publisher mismatch, filtering problem or incorrect article details. When reviewing a report, compare the affected post with a useful example from the same source. Follow the [editorial review](../../docs/rss-quality.md#review-a-report) before changing a shared feed or excluding a source.

For the full [catalog and RSS workflow](../../docs/editorial-workflow.md), see how [resource history and publisher feeds](../../docs/editorial-workflow.md#follow-a-resource-into-rss) interact.

## Change one source

Keep the readable page in [the catalog](../resources/). To bypass discovery, add one object to the `pins` array in [sources.json](sources.json). The `url` must match the catalog exactly. Confirm that the HTTPS endpoint publishes dated articles. A single pin covers all listings of the same URL.

```json
{
  "url": "https://example.org/blog/",
  "feedUrl": "https://example.org/blog/feed.xml"
}
```

The resource page and OPML export prefer pinned feed URLs. Unpinned sources qualify after a successful worker check of a public HTTPS feed. A failed refresh hides its external link until the next success and preserves follows. Blocked endpoints, excluded publishers and detected private links are omitted. A `datedIndex` points to HTML and stays followable in CSBuddy without an external subscription link.

Remove the pin to resume discovery. To keep the listing out of RSS, remove its pin and add the readable URL to `catalogOnly`. Use `blockedFeeds` for a shared feed that should never be attached to another listing. Supply the base URL and an optional `query` object of required parameter values. Additional parameters do not bypass the block.

- `pinnedOnlyTopics` restricts a topic to explicitly mapped URLs. Direct publications take precedence over duplicates from `aggregatorTopics`. Set `"aggregator": true` on a single pin for a community feed that shares its catalog topic with direct publishers.
- A pin may specify one HTML index mode. `datedIndex` matches article paths in a page with article headings and timestamps. `sectionIndex` restricts XML entries to links in a separate section page.
- Publisher rules match the catalog hostname. Use `onlyPaths` to limit reassignment, or `keepPaths` and `keepSourcePath` to preserve original credits.
- Regular expressions are case-insensitive. Write patterns without delimiters and escape backslashes in JSON. Each exclusion combines its conditions. A matching exclusion removes the article. Section exclusions run before inclusions and before the per-feed limit.
- For `identities`, the first capture in `path` is the article ID. Discussion metadata captures a numeric ID, then optional points and comment count. The worker appends the ID to `urlPrefix`.

## Publisher rights

The default `excerpts` mode preserves existing descriptions across the website, public API, exports, personal feeds, Telegram and webhooks. A configured publisher can use `web-only` to keep text in the reader, `links-only` to keep links and attribution without excerpts or `excluded` to suppress the publisher. `maxExcerptLength` accepts 1–240. Add a public `policyUrl` for an explicit `excerpts` override. Never include personal details or confidential agreements. For example, this entry limits website excerpts and removes them from delivery.

```json
{ "hosts": ["blog.example.org"], "mode": "web-only", "maxExcerptLength": 160 }
```

Use exact lowercase hostnames. Check the article, credited source and feed host separately. The strictest applicable restriction wins. A source exclusion in `sources.json` alone does not revoke historical links. Follow [publisher requests](../../docs/publisher-requests.md) for urgent removals.

## Validate and apply

Set the ordered `quickTopics` list in `views.json` to choose immediate shortcuts for the reader. Use existing topic or platform names. Rebuild the site to update the shortcuts. Other topics remain available in Filters.

Define a platform in `views.json` with a unique name and the exact hostname of a catalog home page. The reader and Connections match the credited HTTPS source on that host, including individual authors. Keep each author’s original subject. Rebuild the web app, Hosted service and Private client after changing platforms.

Use the parent label or a qualified label such as `Personal Blogs / Databases` in a view’s `filters.topics`. A single qualified topic groups the view under its parent in the reader. Keep one 30-day preset per personal blog subject and preserve existing preset IDs when renaming subjects. Parent counts include all child posts.

Run `bun run validate` and `bun run check:rss` from the repository root. Validation checks schemas, regular expressions, duplicate keys across entries, topic names, catalog URLs and recipe references. When changing the configuration format, edit [worker schemas](../rss-config.ts) or [reader schemas](../rss-schemas.ts), regenerate with `bun run schemas:rss` and commit the generated schemas with the change.

The running `bun run worker` checks the five worker files before each batch. It validates them together and reconciles mappings, cached posts and publication in a transaction. Invalid edits retain the previous rules and produce a warning. Startup requires valid files. A parser change clears affected HTTP validators and schedules a fresh download while respecting retries. Attribution changes can use cached posts immediately.

The worker image includes a snapshot of this directory. Rebuild and redeploy for image updates. For live editing with Compose, add a read-only directory mount `./data/rss:/app/data/rss:ro` to the worker volumes in a local override. Changes to catalog entries need a fresh worker inventory. Rebuild the web app after changing views or recipes.
