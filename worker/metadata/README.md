# Site metadata and ranking inputs

[loop.ts](loop.ts) seeds jobs from catalog sites and synchronizes page revisions. [schedule.ts](schedule.ts) tracks due work and outcomes. [store.ts](store.ts) persists enrichment results in the worker database.

OpenPageScore signs each GET and shares rate limits as a separate bulk API client. Site previews, icons and Tranco requests follow the [worker robots policy](../README.md).

- [sites.ts](sites.ts) refreshes sites using the preview and icon helpers in [preview.ts](preview.ts). Configure title checks in [preview.json](../../data/catalog-settings/preview.json).
- [ranks.ts](ranks.ts) loads Tranco domain ranks. [openpagescore.ts](openpagescore.ts) handles OpenPageScore data.
- [Catalog ranking](../catalog-ranking.ts) computes the ordering consumed by the web app.

## Check a change

From the repository root, run `bun run check:previews` for preview parsing, icons and rank handling. Run `bun worker/tests/check-runtime.ts` for scheduling and storage changes.

For live refreshes, `bun run refresh:sites` targets all catalog sites and `bun run refresh:ranks` downloads ranking data. Both update worker storage. See [maintenance](../../docs/maintenance.md) before running a full refresh.
