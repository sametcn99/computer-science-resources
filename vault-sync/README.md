# Private vault sync relay

[server.ts](server.ts) exposes the optional sync service for the [Private client](../connections/README.md). Its SQLite database holds the latest encrypted snapshot per vault, single-use challenges and short-lived delivery leases. The relay keeps no revision history. Keep separate backups.

## Change the protocol

Review [shared/vault-protocol.ts](../shared/vault-protocol.ts) and [client vault handling](../connections/vault.ts) together with the server. The client encrypts snapshots and signs requests. The relay checks signatures and revisions and coordinates which device may deliver.

From the repository root, run `bun run build:connections` followed by `bun run check:private` with Playwright Chromium installed. The [integration check](../scripts/check-private.ts) runs the relay in memory.

See [recovery and optional sync](../docs/private-connections.md#recovery-and-optional-sync) for device handover and conflict handling.
