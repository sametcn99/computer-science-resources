# Discord channel publisher

Start with the [Discord guide](../docs/discord.md) for installation, commands and operator settings. This process manages subscriptions through the Gateway. A [Discord webhook](../docs/rss-connections.md) belongs to a separate connection.

## Follow a delivery

1. [Commands](commands.ts), [interactions](interactions.ts) and [panels](panels.ts) handle channel permissions, private drafts and revision checks. Re-register the global command when its definition changes.
2. [Filters](filters.ts) match catalog paths, publishers and keywords against the [inventory](inventory.ts). The container bundles its own catalog. Rebuild the image after editorial changes.
3. [The main loop](main.ts) polls worker events every 15 seconds and refreshes publisher names every five minutes when enabled and connected to storage. [The store](store.ts) queues event references by channel and checks the underlying posts again before sending.
4. [The publisher](publisher.ts) checks for scheduled reports before queued posts. [Message rendering](messages.ts) decides whether to edit the last group, start a new message or include an invite button.

## Check a change

From the repository root, run `bun run check:discord` and `bun run discord:preview`. The latter writes `.storage/discord-preview.html` with sample cards and setup panels. Neither command sends a message. The separate `discord:check` command authenticates with Discord. Registration, emoji sync and test messages change remote state.

Keep one writer for `discord.sqlite` and its lock in `DISCORD_STORAGE` (Compose mounts `discord-data` at `/data`). Preserve this volume when replacing the image. Check the worker publication for missing posts and read access to `CSBUDDY_OUTBOUND_DB` for missing rankings. An idle container can pass its heartbeat check with credentials disabled. Verify the Gateway log and `/csbuddy status` separately.
