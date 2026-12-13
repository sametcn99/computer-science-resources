# CSBuddy Discord bot

## Add CSBuddy to your server

Choose **Add to Discord** on [Home](https://csbuddy.dev/#discord-bot) or above this guide. Select a server you manage. The bot needs View Channel, Send Messages and Embed Links. It posts one welcome card in the system channel or the first writable text channel. If neither is available, use `/csbuddy help` after granting access.

## Channel subscriptions

Open a text or announcement channel where you have Manage Channels. Run `/csbuddy subscribe` and choose the updates you want. Preview matching stories, then press **Subscribe**. Repeat in each destination. Only new events enter the queue. A scheduled ranking can include earlier stories from its reporting window.

Use **New RSS articles** for immediate updates. CSBuddy combines pending articles from the same publisher and can update its last card as more arrive. New resources appear individually or in a count of matching additions. Delivery is silent by default. By default, CSBuddy adds an **Add CSBuddy to your server** button to every tenth new message in each subscribed channel. Updating an existing message does not advance the count. Only the bot operator can change this interval.

## Categories and topics

Select a category to follow all of its topics, including future additions. Narrow it to individual topics or subjects under Personal Blogs. Multiple selections match any chosen branch. All categories follows the full catalog. The bot uses editorial classifications, so a channel devoted to databases can also use keywords to narrow the results.

## Publisher filters

Search by name, domain or URL to include or exclude publishers. Each list accepts up to 24 sources. Exclusions win. New resources use their catalog URL. For articles, the publisher is the credited RSS source.

## Keyword filters

Enter comma-separated words or phrases. Choose **Match any** or **Match all** and select the fields to search. Excluded words always block delivery. A post must pass each active filter group. Saving settings drops pending items that no longer match.

## Daily and weekly reports

At 21:00 Istanbul time, Daily Most Read shares up to five matching stories from the last 24 hours. At 20:00 on Sundays, Weekly Most Read shares up to ten from the last seven days. Both rank by CSBuddy opens. Empty editions are skipped.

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

For personal webhooks or custom schedules, see [RSS Connections](rss-connections.md).

## Troubleshooting and removal

Check the three channel permissions and `/csbuddy status`. After a permission error the bot retries automatically. If an editor expires, open a new one. Removing the bot clears the server's subscriptions. Previously delivered messages remain in Discord.

## Self-hosting

In the Discord Developer Portal enable public Guild Install, choose the Discord Provided Link and set the default scopes to `bot` and `applications.commands` with the permissions above. Leave the Interactions Endpoint URL blank. Configure `DISCORD_APPLICATION_ID` for the publisher and web build, then rebuild the site. Supply `DISCORD_BOT_TOKEN` only to the publisher through your secret manager. Missing credentials keep the service idle. No inbound port is needed.

From the repository root run `bun run discord:check`, then `bun run discord:register` to upsert the global command. Run `bun run discord:emoji-sync` to install the bundled application emoji. Start with `bun run discord:start` or Compose. Keep the discord-data volume across restarts. Set `DISCORD_STORAGE` to override the local directory. The service reads the worker and outbound databases in read-only mode.

Use `bun run discord:preview`, `bun run discord:welcome-preview`, `bun run discord:report-preview` or `bun run discord:emoji-preview` for local HTML samples. Only `bun run discord:test-message` with an explicit `DISCORD_TEST_CHANNEL` sends a test card. Run `bun run check:discord` for offline tests.

Set `DISCORD_REPORTS`, `DISCORD_SILENT`, `DISCORD_WELCOME` or `DISCORD_ANIMATED_EMOJIS` to `false` to disable each default. Set `DISCORD_INVITE_INTERVAL` to the number of new messages between invite buttons across all subscriptions (default `10`). Set it to `0` to disable automatic buttons. The `/csbuddy invite` command remains available. Changing the application ID requires rebuilding the web image.
