# Hosted RSS Connections

[main.ts](main.ts) handles connection management and delivery jobs. [feeds.ts](feeds.ts) serves personal feeds. [store.ts](store.ts) manages connection state and the delivery queue separately from the worker’s read-only RSS publication.

Follow a delivery through [delivery.ts](delivery.ts) and [credential-store.ts](credential-store.ts). For connections that run on the subscriber’s computer, see the [Private client](../connections/README.md).

## Test a local delivery

From the repository root, start the development stack with a temporary webhook store.

```sh
bun run build:catalog
WEBHOOK_STORAGE="$(mktemp -d)" bun run dev:connections
```

Open the [reader](http://127.0.0.1:3010/rss), choose **Connections → New connection → Use local receiver** and retrieve the verification code from the [local inbox](http://127.0.0.1:4319/inbox). Send a test webhook and check the inbox again.

Run `bun run check:connections:ui` in another terminal with Playwright Chromium installed. See [RSS Connections](../docs/rss-connections.md) for filters, schedules and the management API.

[Publisher restrictions](../docs/publisher-requests.md) apply to personal feeds and pending work. New delivery envelopes retain article inputs under encryption until expiry or success. A policy update rebuilds affected digests and cancels untraceable legacy bodies when restrictions apply.
