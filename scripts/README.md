# Repository scripts

Run the commands defined in [package.json](../package.json) from the repository root. Choose checks according to the data or service involved.

Batch imports check that all listings of a URL agree on the price, access check, original contributor, issue and optional `productRelated` and `productRelatedFeed` values. For batch imports, target an existing topic file or subtopic file by its full path key. See [importing resources](../docs/maintenance.md#import-several-resources) for examples.

| Task | Command | Setup |
| --- | --- | --- |
| Test discovery filters, stories, calendar, visits and article selection | `bun run check:discovery` | [Discovery fixtures](discovery.test.ts) |
| Check per-tool preference isolation, binary project files and editor examples | `bun test scripts/editors.test.ts` | [Editor tests](editors.test.ts) |
| Verify downloadable tool examples at 360 px after disconnecting Chromium | `bun run check:toolbox-offline` | [Offline browser check](check-toolbox-offline.ts) with the same loopback fixture as `check:start-ui`. Checks versioned worker URLs, failed integrity checks, retries, removal and offline execution in an isolated browser profile. |
| Verify Start layouts, privacy, learning, toolbox search, every tool example, anonymous usage counts, transfer and offline setup | `bun run check:start-ui` | [Browser check](check-start.ts), Chromium and the [local RSS fixture](../worker/tests/README.md#start-an-offline-reader-fixture) |
| Check the command palette, tool suggestions, queue, start page and storage recovery | `bun run check:discovery-ui` | Chromium, `SITE_URL` and a local production build with the [RSS fixture](../worker/tests/README.md#start-an-offline-reader-fixture) |
| Compare seven completed UTC days | `bun run compare:analytics` | Local desktop with project-specific provider access |
| Check parallel tabs, one publisher click per button action, redirect diagnostics, refresh and opt-out with [real article events](check-article-opens.ts) | `bun run check:analytics-ui` | Local production build and RSS fixture |
| Check analytics counters, private tool rankings, request classification, response codes, expiry, opt-outs and alerts | `bun run check:analytics` | Isolated SQLite databases |
| Verify a production release with a desktop and an emulated mobile browser | `bun run check:analytics-live --record-traffic` | Installed Chrome and a display. Adds nine real views and one outbound click to production. |
| Check analytics keyboard controls, date validation, stale data, responsive rankings, RSS views and live coverage | `bun run check:analytics-ui` | Local production fixture with default tracker, Chromium and `SITE_URL` |
| Check GitHub forms, [new submission evidence and automatic issue metadata](../docs/editorial-workflow.md#check-new-community-submissions), prefilled links and backup choices | `bun run check:forms` | [Local forms](../.github/ISSUE_TEMPLATE/) |
| Validate editorial data, RSS settings and generated schemas | `bun run validate` | Local [catalog](../data/README.md) |
| Review similar summaries and repeated article titles | `bun scripts/validate.ts --review` | [Editorial workflow](../docs/editorial-workflow.md) |
| Regenerate RSS editor schemas | `bun run schemas:rss` | [RSS format definitions](../data/rss/README.md) |
| Assess cached crawler rules offline | `bun run audit:crawler` | [Inventory](crawler-impact.ts) |
| Test bot controls after a web build | `bun run check:bot-ui` | [Local browser checks](check-bot-ui.ts) |
| Check feed processing and storage | `bun run check:rss` | [Worker checks](../worker/tests/README.md) |
| Check crawl directives and RSS hydration with publisher email text | `bun run check:seo` | Running production build with the [RSS fixture](../worker/tests/README.md) and Chromium |
| Review RSS eligibility locally or sample the published RSS sitemap | `bun run seo:rss` or `bun run seo:console --rss` | [Worker storage and Search Console](../docs/maintenance.md#rss-search-visibility) |
| Prepare the Search Console sample or read the verified property | `bun run seo:console` or `bun run seo:console --run` | [Search diagnostics](../docs/maintenance.md#search-diagnostics) |
| Export review candidates | `bun scripts/validate.ts --review` | Local catalog |
| Check grouped pages, expansion and navigation | `bun run check:pagination` and `bun run check:result-windows` | Running site with the [RSS fixture](../worker/tests/README.md) |
| Measure the local system and probe edge cases | `bun run benchmark:system` | [System report](../docs/performance.md#run-the-system-benchmark) |
| Capture the public RSS reader for review | `bun scripts/audit-live-rss.ts` | [RSS review](../docs/editorial-workflow.md) and network access |
| Scan local pages for accessibility issues | `bun scripts/scan-accessibility.ts` | Local site and [axe-core setup](../.agents/skills/fix-accessibility/SKILL.md) |
| Render guides, check navigation and validate diagrams | `bun scripts/check-guides.ts` | [Documentation workflow](../docs/maintenance.md#keep-documentation-in-sync) |
| Exercise both publishers offline | `bun run check:discord` and `bun run check:telegram` | [Discord](../discord/README.md) and [Telegram](../telegram/README.md) tests use fixtures |
| Check shared agent discovery and native calls | `bun run check:agents --browser` | Local production server, Playwright Chromium and `SITE_URL` |
| Exercise preview tools, schema validation and browser fallbacks | `bun run check:webmcp` | [Browser fixture](../docs/maintenance.md#webmcp-verification) |
| Verify private tool opt-in and mocked writes | `bun run check:connections:webmcp` | Local Connections demo on port 3010 or local `SITE_URL` |
| Generate bilingual tool selection evaluations | `bun run eval:webmcp` | [Offline cases and optional model runs](../docs/maintenance.md#webmcp-verification) |
| Check public routes and API reference | `bun run check:api` | Running site with `SITE_URL` set to its origin |
| Test the container stack | `bun run check:compose` | Docker with Compose and the [smoke fixtures](smoke/README.md) |

For repeatable measurements, see [performance scripts](performance/README.md). For operations that modify catalog files or runtime data, review the [maintenance guide](../docs/maintenance.md) and the relevant script before running it.
