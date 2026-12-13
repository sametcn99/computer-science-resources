# CSBuddy Discord bot

Use the bot for channel subscriptions managed inside Discord. For a personal webhook with a custom schedule, use [RSS Connections](rss-connections.md). Each has its own delivery settings. Enabling both in one channel can produce duplicate posts.

## Add CSBuddy to your server

Choose **Add to Discord** on [Home](https://csbuddy.dev/#discord-bot) or above this guide. Select a server you manage. The bot needs View Channel, Send Messages and Embed Links. It posts one welcome card in the system channel or the first writable text channel. If neither is available, use `/csbuddy help` after granting access.

## Channel subscriptions

For example, to set up a quiet database channel, open a server text or announcement channel where you have **Manage Channels**.

1. Run `/csbuddy subscribe`. All four update types start selected. Keep only **Weekly Most Read** for a Sunday digest. Keep **New RSS articles** as well if you want posts as they arrive.
2. Choose **Next**. Use **Choose individual topics within…** to descend through **Articles & Research → Personal Blogs** and select **Databases**. Leave publisher and keyword filters empty for the first preview.
3. Choose **Next → Review → Preview**. The private preview shows up to three matches. With reports alone, it needs ranked articles. An empty preview does not prevent saving.
4. Press **Subscribe**, then run `/csbuddy status` in that channel. Repeat in each destination. The subscription starts at the current event sequence. Reports can include earlier articles from their ranking window.

CSBuddy groups queued articles by publisher within each channel. It can edit the last message for that publisher while space remains. A group holds up to ten embeds and 6,000 characters. New resources appear individually or in a count of matching additions. Delivery is silent by default. By default, CSBuddy adds an **Add CSBuddy to your server** button to every tenth new message in each subscribed channel. Updating an existing message does not advance the count. Only the bot operator can change this interval.

## Categories and topics

Select a category to follow all of its topics, including future additions. Narrow it to individual topics or subjects under Personal Blogs. Multiple selections match any chosen branch. All categories follows the full catalog. The bot uses editorial classifications, so a channel devoted to databases can also use keywords to narrow the results.

## Publisher filters

Search by name, domain or URL to include or exclude publishers. Each list accepts up to 24 sources. Exclusions win. New resources use their catalog URL. For articles, the publisher is the credited RSS source.

## Keyword filters

Enter comma-separated words or phrases, up to 512 characters each for the include and exclude boxes. Choose at least one field from title, summary, source, topic and subtopic. All five start selected.

With `postgresql, query plan`, **Match any** accepts either term. Switch to **Match all** to require both across the selected fields. Excluding `webinar` blocks a match even if both terms are present. **Reset filters** keeps the chosen update types and clears topic, publisher and keyword restrictions.

Use `/csbuddy settings` and **Edit** to revise the selection. **Save changes** drops waiting posts that no longer qualify. Widening the selection does not replay earlier events. A paused channel stays paused until you resume it.

## Daily and weekly reports

At 21:00 Istanbul time, Daily Most Read shares up to five matching stories from the last 24 hours. At 20:00 on Sundays, Weekly Most Read shares up to ten from the last seven days. Both rank by [CSBuddy opens](reader.md#read-at-your-own-pace) and apply channel filters before taking the top results. Empty editions are skipped. The bot can catch up within the scheduled hour. After an uncertain send it records the edition to avoid sending a second copy.

## Commands

| Command                | Action                                            |
| ---------------------- | ------------------------------------------------- |
| `/csbuddy subscribe`   | Set up this channel                               |
| `/csbuddy settings`    | Change filters and delivery preferences           |
| `/csbuddy preview`     | See matching examples privately                   |
| `/csbuddy status`      | Check settings, pending items and delivery errors |
| `/csbuddy channels`    | List configured channels you can see              |
| `/csbuddy pause`       | Stop delivery and clear pending items             |
| `/csbuddy resume`      | Resume from the latest event                      |
| `/csbuddy unsubscribe` | Confirm removal of this subscription              |
| `/csbuddy help`        | See setup instructions                            |
| `/csbuddy invite`      | Get the install link                              |

## Permissions and privacy

Help and invite are public commands. Management requires Manage Channels. Settings panels are private to the person who opens them. The bot uses the Guilds intent and does not read conversations. It stores server and channel IDs, preferences, counters and delivery references. Article references expire within 30 days. Links use the same anonymous open counts as the RSS reader. Discord identifiers stay out of analytics.

## Troubleshooting and removal

| Symptom | What to check |
| --- | --- |
| The editor expired or settings changed | Drafts expire after ten minutes. Open a new panel in the same channel and review any edits another manager saved. |
| The preview is empty | Check the content types, then remove keyword and publisher restrictions one at a time. A report needs at least one qualifying article with opens. |
| Status shows **Retrying** | Restore View Channel, Send Messages and Embed Links in that channel. A 403 starts a five-minute retry delay. |
| No messages after editing a paused subscription | Run `/csbuddy resume`. Pausing clears pending posts and resuming skips events that arrived during the pause. |

Confirm **Unsubscribe** to remove one channel’s settings and queue. A delivery already in flight can still arrive. Removing the bot clears the server’s subscriptions. Earlier messages remain in Discord.

## Self-hosting

In the Discord Developer Portal enable public Guild Install, choose the Discord Provided Link and set the default scopes to `bot` and `applications.commands` with the permissions above. Leave the Interactions Endpoint URL blank. Configure `DISCORD_APPLICATION_ID` for the publisher and web build, then rebuild the site. Supply `DISCORD_BOT_TOKEN` only to the publisher through your secret manager. Missing credentials stop the local process. The Compose container stays idle and continues to update its heartbeat. No inbound port is needed.

With the worker and app running, check the Gateway and register the global command once per application or after changing its definition. Registration changes the Discord application. The optional emoji sync creates missing emoji. Run the following from the repository root for Compose.

```sh
docker compose build discord
docker compose run --rm discord bun dist/check.js check
docker compose run --rm discord bun dist/check.js register
docker compose up -d --build app discord
docker compose logs --tail 40 discord
```

Look for `Discord connected`, then verify `/csbuddy help` in a server. For direct Bun runs, use `bun run discord:check`, `bun run discord:register`, optionally `bun run discord:emoji-sync`, then `bun run discord:start`. Keep one publisher per `discord-data` volume. Direct runs use `.storage/discord` unless `DISCORD_STORAGE` overrides it. See [publisher storage and diagnostics](../discord/README.md).

Use `bun run discord:preview`, `bun run discord:welcome-preview`, `bun run discord:report-preview` or `bun run discord:emoji-preview` for local HTML samples. Only `bun run discord:test-message` with an explicit `DISCORD_TEST_CHANNEL` sends a test card. Run `bun run check:discord` for offline tests.

Set `DISCORD_REPORTS`, `DISCORD_SILENT`, `DISCORD_WELCOME` or `DISCORD_ANIMATED_EMOJIS` to `false` to disable each default. Set `DISCORD_INVITE_INTERVAL` to the number of new messages between invite buttons (default `10`). One setting applies to every subscription, with a separate counter per channel. Set it to `0` to disable automatic buttons. The `/csbuddy invite` command remains available. Changing the application ID requires rebuilding the web image.
