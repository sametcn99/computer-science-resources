# Private Connections client

[main.ts](main.ts) runs the local manager and delivery process. [ui.tsx](ui.tsx) provides the management interface, [public-feed.ts](public-feed.ts) reads public CSBuddy data and [vault.ts](vault.ts) handles encrypted snapshots.

The private image includes the [shared destination validator](../shared/public-destination.ts) used by webhook configuration. It does not need crawler code or signing keys.

The client must stay online for deliveries. It uses `~/.csbuddy-private` unless `PRIVATE_STORAGE` is set. The manager listens on loopback port 4325 and personal feeds use port 4326.

## Build and test

Run from the repository root with Playwright Chromium installed for the integration check.

```sh
bun run build:connections
bun run check:private
```

The build produces `.cache/private/csbuddy-connections`. Follow the [setup and recovery guide](../docs/private-connections.md) before initializing a real profile. Keep the recovery file outside the repository. The [sync relay](../vault-sync/README.md) is optional and disabled by default.

[Public feed refresh](public-feed.ts) retrieves changed publisher restrictions and applies them to the local event cache. Restart with an updated binary to receive the [policy changes](../docs/publisher-requests.md).
