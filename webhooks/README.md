# Hosted RSS Connections

[auth.ts](auth.ts) handles management sessions and forwards signed requests to [main.ts](main.ts). The engine matches events, schedules jobs and sends signed requests to [delivery.ts](delivery.ts). [feeds.ts](feeds.ts) serves personal feeds. [store.ts](store.ts) manages connection state and the delivery queue separately from the worker’s read-only RSS publication.

[Destination checks](config.ts) use the [shared HTTPS validator](../shared/public-destination.ts) independently of the crawler.

Follow a delivery through [delivery.ts](delivery.ts) and [credential-store.ts](credential-store.ts). For connections that run on the subscriber’s computer, see the [Private client](../connections/README.md).

## Test a local delivery

From the repository root, start the development stack with a temporary webhook store.

```sh
bun run build:catalog
CONNECTIONS_FIXTURE=1 WEBHOOK_STORAGE="$(mktemp -d)" bun run dev:connections
```

Open the [reader](http://127.0.0.1:3010/rss), choose **Connections → New connection → Continue with Hosted → Use local receiver** and follow the [draft verification steps](../docs/rss-connections.md#run-locally). Check the [local inbox](http://127.0.0.1:4319/inbox) for the challenge and the delivered request.

Run `bun run check:connections:ui` in another terminal with Playwright Chromium installed. See [RSS Connections](../docs/rss-connections.md) for filters, schedules and the management API.

[Publisher restrictions](../docs/publisher-requests.md) apply to personal feeds and pending work. New delivery envelopes retain article inputs under encryption until expiry or success. A policy update rebuilds affected digests and cancels untraceable legacy bodies when restrictions apply.
