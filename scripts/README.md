# Repository scripts

Run the commands defined in [package.json](../package.json) from the repository root. Choose checks according to the data or service involved.

For batch imports, target an existing topic file or subtopic file by its full path key. See [importing resources](../docs/maintenance.md#import-several-resources) for examples.

| Task | Command | Setup |
| --- | --- | --- |
| Validate editorial data, RSS settings and generated schemas | `bun run validate` | Local [catalog](../data/README.md) |
| Regenerate RSS editor schemas | `bun run schemas:rss` | [RSS format definitions](../data/rss/README.md) |
| Check feed processing and storage | `bun run check:rss` | [Worker checks](../worker/tests/README.md) |
| Prepare the Search Console sample or read the verified property | `bun run seo:console` or `bun run seo:console --run` | [Search diagnostics](../docs/maintenance.md#search-diagnostics) |
| Export review candidates | `bun scripts/validate.ts --review` | Local catalog |
| Check grouped pages, expansion and navigation | `bun run check:pagination` and `bun run check:result-windows` | Running site with the [RSS fixture](../worker/tests/README.md) |
| Render guides, check navigation and validate diagrams | `bun .agents/skills/sync-codebase-docs/scripts/check-guides.ts` | [Documentation workflow](../docs/maintenance.md#keep-documentation-in-sync) |
| Exercise both publishers offline | `bun run check:discord` and `bun run check:telegram` | [Discord](../discord/README.md) and [Telegram](../telegram/README.md) tests use fixtures |
| Check public routes and API reference | `bun run check:api` | Running site with `SITE_URL` set to its origin |
| Test the container stack | `bun run check:compose` | Docker with Compose and the [smoke fixtures](smoke/README.md) |

For repeatable measurements, see [performance scripts](performance/README.md). For operations that modify catalog files or runtime data, review the [maintenance guide](../docs/maintenance.md) and the relevant script before running it.
