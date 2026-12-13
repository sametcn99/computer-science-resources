# Telegram channel publisher

This service posts to one public channel. See [setup and recovery](../docs/telegram.md) for the target, permissions, retry behavior and optional pinned index. Personal [Telegram connections](../docs/rss-connections.md) use a separate queue and credentials.

## Choose a check

Run commands from the repository root. Check the configured channel before enabling a real bot.

| Command | Effect |
| --- | --- |
| `bun run check:telegram` | Runs the offline regression suite. |
| `bun run telegram:preview` | Prints a sample article payload locally. |
| `bun run telegram:catalog-preview` | Reads public publisher facets from the site and builds a local HTML preview. |
| `bun run telegram:report-preview` | Reads public rankings at the configured site origin and prints sample reports. |
| `bun run telegram:check` | Contacts the Bot API to verify the channel and posting permission. |
| `bun run telegram:test-message` | Sends a real sample to the configured channel. |
| `bun run telegram:start` | Starts continuous publication, including enabled reports and directory updates. |

## Trace a queued item

[The main loop](main.ts) reads events from the worker. [The store](store.ts) persists the channel cursor, queue and editable group in `telegram.sqlite`. Preserve `telegram-data` in Compose or the local `TELEGRAM_STORAGE` directory (default `.storage/telegram`). The first poll establishes a baseline. A restart with an empty volume skips the existing backlog.

Check [single messages](message.ts), [group limits](stack.ts) and [API calls](publisher.ts) together when changing the format. [Most Read reports](reports.ts) fetch public rankings. [Directory updates](directory-sync.ts) combine a [build-time inventory](inventory.ts) with active publisher data. Rebuild the image after changing the catalog.
