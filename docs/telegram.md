# Official Telegram channel

[CSBuddy on Telegram](https://t.me/CSBuddy_feed) follows the public RSS reader. The optional publisher groups queued articles by publisher. A single article starts as a silent message with a bold linked title and an optional quoted summary of up to 300 characters. The footer includes searchable publisher and topic hashtags (for example, `#ExampleDevBlog · #PersonalBlogs`) and the original publication date in UTC when available. Identical tags appear once. The title links straight to the publisher with referral parameters. **Read article** uses a CSBuddy 302 redirect and records an anonymous open. **Details** opens the short RSS summary, related links and sharing controls. Both buttons expire 30 days after publication. The title still works while the original URL remains available. **More blogs** or **More articles** opens the same topic in the CSBuddy reader. It uses the worker's event stream independently of [personal Connections](rss-connections.md).

When multiple resource announcements are waiting, the channel receives one message with the number of pending additions, `#CSBuddy · #NewResource` and the most recent addition date in UTC. **All resources** opens the catalog and **RSS Feed** opens the reader. Regular articles keep their place relative to one another. A single new resource gets one channel post with `#NewResource`, **View resource** and **All resources**. The worker skips the initial inventory and keeps its announcement history across restarts. The publisher must have completed its first poll before new events arrive.

On Home, choose **Follow on Telegram** below **Open RSS Feed** to open the configured public channel in a new tab. The link appears when a public channel is available.

For per-channel subscriptions on Discord, see the [Discord bot guide](discord.md).

## Queued articles by publisher

The oldest pending article determines which publisher goes first. Each dispatch gathers articles with the same RSS source URL from across the queue in arrival order, including articles separated by other publishers or resource announcements. It sends as many as fit in one [rich message](https://core.telegram.org/bots/api#rich-message-limits). The publisher counts up to 32,768 Unicode characters of visible and collapsed text and 500 blocks, including nested paragraphs. There is no fixed article count. The newest arrival is expanded at the top. Each section keeps its own date and links, including **Original** for the direct publisher URL. The footer and reader shortcut use the latest article's tags and topic.

Later arrivals from the same source [edit the last post](https://core.telegram.org/bots/api#editmessagetext) in place, even across publisher restarts. A single article can become a stack. Overflow starts a new message. A different source, resource announcement, report, directory publication or the earliest article expiry closes the previous group. The publisher tracks its own posts only. It cannot detect messages posted manually or by other bots.

A rejected edit (400) leaves the pending articles queued for a new message. A forbidden edit (403) closes the group and pauses delivery for a permission check before retrying as a new post. If Telegram rejects a new rich message (400), the first pending article retries on its own. A repeated edit that Telegram reports as unchanged counts as delivered. Client versions may display rich blocks differently.

## Set up the bot

1. For your own installation, create a public channel you control. Set `TELEGRAM_CHANNEL` to its handle before enabling the publisher. The default target is the official channel `@CSBuddy_feed` even on a custom site origin.
2. In [BotFather](https://t.me/BotFather), send `/newbot`, choose a name such as **CSBuddy Publisher** and an available username ending in `bot`.
3. Add the bot as a channel administrator with **Post Messages** permission. Also grant **Edit Messages** if you enable the pinned index. No webhook or inbound port is required.
4. Set the following runtime variables in Coolify or your Compose environment. Keep the token in a secret field. Avoid sharing resolved Compose configuration, which includes secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | Empty | BotFather token, passed only to the publisher |
| `TELEGRAM_CHANNEL` | `@CSBuddy_feed` for publishing | Public channel handle including `@`. Set this explicitly for other channels. |
| `NEXT_PUBLIC_SITE_URL` | `https://csbuddy.dev` | Public origin for buttons and referral links. Match the web build. |
| `TELEGRAM_CATALOG` | `false` | Enable the pinned channel index and category hashtags. Requires Post Messages and Edit Messages in the channel. |
| `TELEGRAM_REPORTS` | Enabled for `@CSBuddy_feed` only | Set `true` or `false` to override daily and weekly Most Read reports. |
| `TELEGRAM_SILENT` | `true` | Send without notification sound |
| `TELEGRAM_PREVIEWS` | `false` | Enable article link previews with `true` |

A missing, malformed or rejected token disables publishing for any channel. Local startup exits successfully and the Compose container stays idle with its health check running. Replace the token and restart the local publisher or recreate the container to resume. The official site links to the channel in the footer and RSS reader even while publishing is disabled. Rebuild the web image after changing the public channel handle so static footers use the new link. Other site origins show the link only with an explicit valid handle. Supplying a token alone targets the official channel.

## Most Read reports

The publisher reads the same public `/rss/most-read.json` endpoint as Home at `NEXT_PUBLIC_SITE_URL`. It preserves API order and uses the [anonymous open counts](architecture.md#article-details-redirects-and-most-read). Website opens of an article share a 30-minute window per browser. Verified Telegram and Discord redirects share a separate 30-minute article cookie when accepted by the browser. Telegram channel views do not count. Nonzero share and save counts appear separately for each listed article and do not affect rank. A story can qualify even if it never appeared on Telegram.

| Time in Europe/Istanbul | Window        | Articles |
| ----------------------- | ------------- | -------- |
| Every day at 21:00      | Last 24 hours | Up to 5  |
| Sunday at 20:00         | Last 7 days   | Up to 10 |

Each report is one unpinned message. The totals cover only the listed stories and their distinct sources. Linked titles use publisher URLs with the existing referral rules. Details points to CSBuddy and follows the same 30-day expiry as regular posts. The Most Read button opens the current ranking for the selected window. The RSS Feed button opens the reader. The catalog pin stays in place.

Use `bun run telegram:report-preview` to print both reports from the current rankings without sending a message. The publisher checks once per minute while the channel is verified and delivery is available. After downtime it can recover within the scheduled local hour. Empty rankings skip that edition. Failed ranking requests and explicit Telegram rejections can retry within that hour, respecting rate limits. To avoid duplicate reports after an uncertain send, the bot leaves that edition reserved and logs the error. Check the channel manually if a send timed out.

The `channel_reports` table in the publisher volume stores only the latest day and delivery status per channel and period. It contains no articles or counts. Keep the volume when restarting the service.

## Pinned channel index

Run `bun run telegram:catalog-preview` from the repository root to create `.storage/telegram-catalog.html`. An optional output path overrides the default. The local HTML simulates a Telegram client with expandable sections. The preview reads the local catalog and public RSS publisher facets without calling the Bot API. Hashtag clicks demonstrate search locally.

After reviewing the preview, enable `TELEGRAM_CATALOG=true` and recreate the Telegram service. The bot posts one [rich message](https://core.telegram.org/bots/api#sendrichmessage) when a nonempty publisher list is available. It uses the same HTML as the preview. The Telegram image builds a compact inventory from the catalog. Rebuild it when editorial data changes. The publisher list comes from the latest SQLite publication, excluding catalog announcements. New article messages carry matching category, topic and publisher hashtags. Earlier posts keep their original tags.

The service checks once a minute, publishes the first directory immediately and batches later changes for five quiet minutes or up to 30 minutes during continuous updates. Ordinary posts from existing publishers do not trigger a new index. Each replacement is sent, pinned and only then is the preceding catalog unpinned by its recorded ID. Older messages stay in the channel. Other pins are untouched. The Telegram volume stores the revision hash and IDs for restart and retry. A lost response after a successful send may cause a duplicate. If posting succeeds but Edit Messages is missing, the bot keeps the new message ID and retries pinning every five minutes. The old pin stays until pinning succeeds. If the index exceeds Telegram's size limits, the existing pin remains and article delivery continues.

## Verify and start

Check the variable names in [the environment template](../.env.example). Supply the bot token through your runtime secret manager. Set the public channel explicitly and verify the reported handle before starting the service. See the [publisher README](../telegram/README.md) for the difference between local previews, read-only checks and sends.

From the repository root, use `bun run telegram:preview` for a local sample. With the runtime variables set, `bun run telegram:check` checks identity and posting permission without sending. The separate `bun run telegram:test-message` command posts a public sample to the configured channel. Use `bun run telegram:start` for continuous local delivery with a running worker. Local state defaults to `.storage/telegram` and can be moved with `TELEGRAM_STORAGE`.

For Compose, verify the target before starting delivery.

```sh
docker compose build telegram
docker compose run --rm telegram bun dist/check.js
docker compose up -d --build app worker telegram
docker compose logs -f telegram
```

In Coolify, keep one replica on the worker host, leave the service private and preserve the `telegram-data` volume. Redeploy after changing runtime settings. Verify the channel in the logs, the link on `/rss` and the next new article. Run `bun dist/check.js` in the publisher container for a permission check. To intentionally post a public test from that container, run `bun dist/check.js test-message`.

## Delivery and recovery

The publisher uses the [grammY API client](https://grammy.dev/guide/api) for permission checks and delivery, and [FormattedString](https://grammy.dev/plugins/parse-mode) for message entities. No update listener runs. The SQLite queue owns rate limiting and retries so a single dispatch only makes one publication or edit attempt.

The first successful poll records the current event sequence without replaying the archive. On an empty database, the first subsequent batch counts as new. Start after the initial worker import to skip that batch. Polling runs every 15 seconds, reading the current snapshot in pages of 500 events before dispatch. Article posts and edits are spaced at least 1.5 seconds apart. Each dispatch can acknowledge multiple queue rows in one transaction.

The private SQLite file in `/data` stores a cursor per channel, pending payloads, URL history, Telegram message IDs and the latest editable group in `channel_stack`. Group content is cleared on replacement or at the earliest member deadline. At the 30-day publication deadline the publisher drops queued and completed rows while retaining the channel cursor and identity. Old messages on Telegram are unaffected. Back it up with the service stopped. Losing it skips queued work and resets deduplication. The publisher pins the numeric channel ID and pauses if the same handle resolves to another channel. A renamed handle starts a new history.

- For a pause, verify the channel, token and posting permission. The publisher retries channel permission failures after five minutes. Token rejections (401 or 404) disable delivery until restart. Revoke exposed tokens through BotFather and replace the secret.
- Rate limits respect Telegram's retry delay. Temporary failures back off. A timeout or crash after Telegram accepts a message can produce a duplicate on retry.
- Invalid or repeatedly rejected articles are logged by queue ID and marked failed. Check the publisher logs for sequence gaps after prolonged downtime. If the worker sequence moves backwards, the publisher resets its cursor to the current end.
- The health check tracks loop liveness. Check delivery logs separately for permission errors and RSS availability. Stop the publisher to pause delivery while preserving its queue.

Run `bun run check:telegram` for offline tests and `bun run check:compose` for the isolated fake Telegram delivery test.
