# Docker Compose smoke tests

Run `bun run check:compose` from the repository root with Docker and Compose available. [check-compose.ts](../check-compose.ts) combines the [root stack](../../compose.yaml) with this [test override](compose.yaml) under a unique project name.

## What the test replaces

- [publishers.ts](publishers.ts) supplies synthetic publisher responses to the worker. The worker still parses XML and publishes articles, including a recent test item that the check expects to find.
- [telegram.ts](telegram.ts) simulates Telegram channel checks, single messages, rich messages and edits to the test message. This covers both a fresh post and an update to an existing publisher stack. The override uses a test channel and isolates Telegram and publisher traffic on internal networks.
- The Discord service receives a synthetic application ID and an empty token. The test checks the install link and empty subscription database. No live Gateway session is required.

The runner builds images, starts services, checks the app before and after worker startup and exercises restarts. Its cleanup removes the test project’s volumes and local service images. Keep the preload scripts confined to the test override.
