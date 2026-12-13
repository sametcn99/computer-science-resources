# Background worker

[main.ts](main.ts) runs three tasks concurrently. [RSS ingestion](rss/README.md) publishes articles, [metadata refresh](metadata/README.md) updates site information and [catalog-ranking.ts](catalog-ranking.ts) computes catalog order.

[runtime.ts](runtime.ts) owns the SQLite schema and migrations. The worker writes to `CSBUDDY_STORAGE` (default `.storage`). Readers use [shared runtime helpers](../shared/runtime/database.ts). Use a separate directory for [test fixtures](tests/README.md). See [RSS settings](../data/rss/README.md) for live rule updates and Docker mounts.

## Run from the repository root

- `bun worker/main.ts --init` initializes storage and reconciles queues without polling publishers.
- `bun run worker` runs continuously and contacts external sources.
- `bun worker/main.ts --health` checks worker heartbeats and RSS publication. Use it while the worker is running.

See [maintenance](../docs/maintenance.md) for deployment and recovery.

Use [the removal command](rss/remove.ts) for [publisher requests](../docs/publisher-requests.md). The bundled worker image provides `bun rss-remove.js` and shares the worker volume.
