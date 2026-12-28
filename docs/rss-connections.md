# RSS Connections

Choose **Hosted** to run personal feeds and webhook deliveries continuously on CSBuddy. The delivery service can decrypt your bot tokens. Choose **Private** to keep credentials on your own device and optionally sync encrypted settings. Follow the [Private setup guide](private-connections.md). The rest of this guide covers Hosted.

[Personal feeds](#personal-feeds) · [Recipes](#automation-recipes) · [Webhook setup](#create-a-connection) · [Filters](#choose-articles) · [Schedules](#schedule-deliveries) · [Templates](#customize-the-payload) · [Manage connections](#manage-existing-connections) · [History](#check-delivery-history) · [Lifecycle](#connection-lifecycle) · [Recovery](#recover-access) · [Unsubscribe](#stop-deliveries) · [How it works](#how-connections-works) · [Delivery queue](#inside-the-delivery-queue) · [Operations](#operating-the-service) · [API](#management-api) · [Local setup](#run-locally)

To keep a list in the browser, [save an RSS view](reader.md#follow-a-subject). For delivery to another reader or app, open **RSS → Connections**. On narrow screens, choose **More feed actions → Connections**. Choose **New connection → Continue with Hosted** or **Continue with Private**. Choose **Import** for Hosted recovery files, pairing links and webhook recovery.

When you have unsaved edits, clicking outside the Connections drawer, pressing Escape, closing it with × or choosing **Cancel** in the first step asks for confirmation. Dismiss the prompt to keep editing. Moving between steps keeps your changes.

## Personal feeds

1. Open **RSS → Connections → New connection → Continue with Hosted** and select **Personal feed**. Enter a name that you are comfortable sharing with readers.
2. Choose **Next**, set your filters and select **Create feed**. No destination URL or verification code is required.
3. Download the private recovery backup and choose **Done**. Choose **Copy URL** next to **RSS 2.0**, **Atom** or **JSON Feed**. Paste the URL into your reader’s subscription dialog. The reader controls polling. Server-side webhook schedules apply only to outgoing webhooks.
4. Store the downloaded backup offline. A feed-only connection has no webhook for lost-key recovery.

For an existing active webhook, select **More actions → Enable personal feed**. The links share the connection name and filters. Editing filters updates all three formats. **Disable links** removes the read URLs while keeping webhook deliveries active.

| Format        | Path                  | Content type            |
| ------------- | --------------------- | ----------------------- |
| RSS 2.0       | `/feeds/{token}.xml`  | `application/rss+xml`   |
| Atom          | `/feeds/{token}.atom` | `application/atom+xml`  |
| JSON Feed 1.1 | `/feeds/{token}.json` | `application/feed+json` |

Each URL grants read access to the latest 50 matches or the selected number of [Most Read](#most-read) matches. Both can include articles published before creation. Anyone with a URL can derive the other two formats. The URL contains a separate read token. Keep the management link private. **Rotate links** invalidates all three subscription URLs immediately. Update readers after rotation. Rotating a management key keeps read URLs valid.

Paused subscriptions return HTTP 503 with a one-hour retry interval. Pending, stopped, deleted or revoked links return 404. Clients can send `If-None-Match` with the last ETag for a 304 response when content is unchanged. The three URLs share a 60-read limit per minute. Age-based filtering can take up to one minute to refresh.

## Automation recipes

Open **Recipes**. Search by app, schedule or keyword and filter by Messaging, Automation, Notifications or RSS. Expand **Sample payload** to inspect an example. Select a starting point and review the prefilled settings. General recipes offer **Use as RSS** for a standalone subscription. Choose your destination app or **Personal feed**, customize the filters and save. The suggested schedules below apply to webhooks. Times use the browser’s time zone by default.

| Recipe | Selection | Suggested delivery |
| --- | --- | --- |
| [Telegram Tech Digest](#telegram-setup) | Technical articles from the last seven days | Daily at 09:00 |
| Most Read Daily | Top 5 by opens in the last 24 hours | Daily at 09:00 or **Use as RSS** |
| Most Read Weekly | Top 10 by opens in the last 7 days | Mondays at 09:00 or **Use as RSS** |
| Telegram Most Read | Top 5 by opens in the last 24 hours | Daily at 09:00 |
| Slack Most Read in Engineering | Top 10 from Engineering Publications by opens in the last 7 days | Mondays at 09:00 |
| Hacker News Daily | Hacker News, last 24 hours | Daily at 09:00 |
| DEV.to Daily | DEV Community and individual DEV.to authors, last 24 hours | Daily at 09:00 or **Use as RSS** |
| AI Research Radar | Academic journals and research archives with AI, machine learning, artificial intelligence, LLM or deep learning, last 30 days | Instant |
| Engineering Weekly | Engineering publications, last seven days | Mondays at 09:00 |
| Show HN Projects | Show HN source, last seven days | Instant |
| Security Briefing | Search for security across sources, last seven days | Daily at 09:00 |
| Discord Project Watch | Show HN, last seven days | Instant |
| Slack Engineering Digest | Engineering publications, last seven days | Mondays at 09:00 |
| n8n Research Pipeline | Academic journals and research archives, last 30 days | Instant |
| Make Article Roundup | Technical articles, last seven days | Hourly |
| Zapier Hacker News | Hacker News, last 24 hours | Instant |
| Gotify Security Alerts | Search for security, last seven days | Instant |
| ntfy Machine Learning | Machine learning, last seven days | Daily at 09:00 |

### Share a recipe

Open **My connections → More actions → Share recipe**. Inspect the public JSON and choose **Copy recipe link**. The link carries a versioned recipe in `/rss#recipe=…`. Anyone with it can read the filters (including search text and source URLs), schedule, provider and selected presentation options. Review them for private information. Reduce the source selection if the link exceeds the size limit.

Opening a link prepares an editable draft. The recipient must supply their own destination, review settings and save. The link excludes the original connection name, destination credentials, chat and thread IDs, private read and management keys, raw templates, media and HTTP action URLs. Custom bodies revert to defaults. Private recovery exports grant management access and must never be shared as recipes.

### App setup

Select a recipe or switch apps under **Destination**. Switching clears destination credentials and resets the method, template and body format. Saving an app change requires a fresh URL and verification. The article filters and schedule are preserved. Existing custom templates keep their original behavior. Presets use only supported Destination settings. Select **Custom template** to send all your custom properties. Use **Custom** for a generic HTTP receiver.

- **[Discord](https://docs.discord.com/developers/resources/webhook)**. Copy the channel webhook from **Integrations → Webhooks**. Optionally set a sender name and avatar URL. Automatic mention parsing is disabled by default. CSBuddy splits long digests to fit 2,000 characters including the stop link.
- **[Slack](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/)**. Paste the incoming webhook for the selected channel. Toggle link and media previews independently.
- **[n8n](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/)**. Publish a POST Webhook node and paste the production URL. Choose a bearer token or pre-signed JWT without the prefix, Basic credentials, or an API-Key or X- header. CSBuddy does not issue or renew tokens.
- **[Make](https://apps.make.com/gateway)**. Select a Custom webhook trigger, paste the URL and optionally enter the API key. CSBuddy sends it in `x-make-apikey`. Choose whether to include the connection name.
- **[Zapier](https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Zaps-from-webhooks)**. Use a Catch Hook URL. Enable **First article fields** to add `first.title`, `first.url` and `first.source` alongside the full items array.
- **[Gotify](https://gotify.net/docs/pushmsg)**. Enter the server base URL and an application token. CSBuddy appends `/message` and sets `X-Gotify-Key`. Customize the notification title and numeric priority.
- **[ntfy](https://docs.ntfy.sh/publish/)**. Supply a server URL, private topic and optional bearer token. Subscribe before verification. Choose priority and comma-separated tags. Advanced `X-Priority` and `X-Tags` headers take precedence. Text digests split at 4,096 bytes including the stop link.

For n8n, Make and Zapier, enable **Event type** and **Delivery ID** for routing and deduplication. Inspect the trigger body to get the verification code. Filter out `webhook.verification` and `webhook.recovery` before running downstream actions. After verification use **Test webhook** to map actual article data.

For Gotify and ntfy, use the complete URL including `/message` or the topic for webhook recovery. Only use destinations with trusted readers. Anyone with the original endpoint and access to its recovery messages can take control. When replacing a credential or advanced headers, re-enter both together. Leaving both empty keeps the stored headers for the same destination.

### App payloads

Open **Payload** to see an example using the current filters. Sample previews work before you have any matches. The visual cards approximate the receiving app. Images are not fetched by the editor. Expand the body or notification headers to inspect the generated request. Delivery IDs, timestamps, authentication, signatures and unsubscribe information are finalized at dispatch. Use **Test webhook** after verification to check the actual result.

#### Discord

For server-managed channel subscriptions, [add the CSBuddy bot](discord.md). Use a personal webhook for custom schedules and templates.

Choose **Embeds** for linked article cards. Set a color, thumbnail, image and footer. Toggle source, topic, date, summaries, heading, silent delivery and text to speech. A single article with a URL up to 512 characters can have a link button. **Text** includes the URL in the message and can suppress automatic embeds. Presets disable mentions. Large requests split at [Discord message limits](https://docs.discord.com/developers/resources/message) including ten embeds or 6,000 combined embed characters.

Under **Destination** use an existing thread ID, or set a new forum post name and optional comma-separated tag IDs. The latter creates a new post on every request including verification and recovery. Use a private channel. A change of thread or forum settings requires verification. Under **Poll**, enter a question and 2–10 answers, one per line. Set a duration and optionally allow multiple choices. The question and forum name accept `{{title}}` for the first article. Each part of a split digest gets its own [poll](https://docs.discord.com/developers/resources/poll).

#### Slack

Choose [Block Kit](https://docs.slack.dev/reference/block-kit/blocks/) for a header, article sections, URL buttons, dividers, image and footer. The text fallback supports notifications. Use **Text** for a plain message. Set the parent message timestamp in **Destination** to reply in a thread. Slack controls the sender and channel for an incoming webhook. Disable buttons if your app cannot handle interaction callbacks. Article titles in blocks remain linked. The queue reserves room for the stop link and spaces deliveries to the same webhook at least one second apart.

#### Gotify and ntfy

Both presets support plain notifications and Markdown, summary, source, topic, date and opening the first article on tap. Only use media and action URLs that readers may see.

- **Gotify** supports a large image and a [client action](https://gotify.net/docs/msgextras). A supported client sends an empty POST to your URL when a reader presses the button. The web client needs CORS. Use a harmless endpoint without secrets. For other client extras use Custom template with JSON.
- **ntfy** supports a title with `{{title}}`, article and source feed buttons, clear on tap, icon and attachment URLs, delivery delay, cache and Firebase switches. A shared sequence ID can update an earlier notification on supported servers. Delay requires caching. Advanced headers override generated headers. Verification and recovery skip generated actions and delays.

#### n8n, Make, Zapier and Custom

Select the request shape to match your workflow. Article fields can include title, URL, summary, source name, source URL, topic, publication and discovery times. Under **Destination** the three automation apps also offer count, connection name, event, delivery ID, timestamp and a copy of the first article. Text uses message controls instead.

| Format | Delivery |
| --- | --- |
| Article list | A JSON object with a configurable list key. Use an Iterator in Make to process each item. |
| Per article | One flat JSON object and a unique delivery ID per article, including scheduled batches. |
| Array | A top-level JSON array. Zapier Catch Hook can trigger once per object. The batch shares one delivery ID, so use the article URL too for deduplication. |
| Form | One URL-encoded request per article. Nested first article data is serialized as JSON. |
| Text | Plain article messages for n8n raw bodies, Zapier Catch Raw Hook and Custom. |

Use the n8n production URL and inspect the Webhook node output. In Make run the scenario once with real article data to determine the structure. Use Catch Raw Hook in Zapier when your workflow needs raw headers or text. Account setup, OAuth grants, binary uploads and handling interaction callbacks remain outside CSBuddy.

### Telegram setup

1. Choose **Connections → Recipes → Telegram Tech Digest**, or select **Telegram** in any webhook recipe.
2. Create a bot with [@BotFather](https://t.me/BotFather) using `/newbot`. Paste the private token into **Bot token**. CSBuddy constructs the [sendMessage](https://core.telegram.org/bots/api#sendmessage) URL and stores it encrypted.
3. For a channel, add the bot as an administrator with permission to post and enter the channel’s `@username` or numeric chat ID. For a group, add the bot and enter the group ID. For a private chat, start the bot first and use your numeric chat ID. Your bot’s incoming updates contain the ID in `message.chat.id` or `channel_post.chat.id`.
4. For a forum topic, enter the positive numeric `message_thread_id` in **Forum topic ID**. Leave it blank for the main chat. Adjust filters and timing, then choose a message style under **Payload**.
5. Create the connection and enter the six-digit code sent to the selected chat or topic. Changing the bot, chat ID or topic requires fresh verification.
6. Download the recovery backup and keep it private. Telegram messages can be public, so they contain no unsubscribe link and webhook recovery is disabled. Use the management link to pause or delete the connection.

#### Telegram messages

- **Headlines** links each article title to its original page and lists its source. Digests use the connection name as a heading and number each entry.
- **Summaries** adds up to 240 characters per article. The Telegram preview shows matching articles or an example when no loaded articles match.
- **Custom JSON** uses your own [sendMessage](https://core.telegram.org/bots/api#sendmessage) template. Existing connections keep this mode. Configure notification, forwarding, previews and buttons in the JSON. CSBuddy supplies the chat and topic from Destination.

In Headlines and Summaries, **Silent delivery** mutes notification sounds and **Protect content** restricts forwarding and saving. **Link preview** requests a preview for the first URL. Telegram controls the final appearance. **Article button** adds a Read article button for single posts. All titles in digests are clickable.

CSBuddy counts Telegram text in UTF-16 units and splits digests above 4,096 units into smaller messages. A single oversized item records 413. Queued posts to the same bot and chat are spaced apart. When Telegram returns a rate limit, the service uses its retry delay alongside the standard retry schedule.

## Create a connection

You need a webhook URL and access to the messages or request logs at that destination. For a trial on your computer, start with [Run locally](#run-locally).

1. Open the RSS reader and choose **Connections → New connection**. If you already have a filtered view open, the editor starts with its source, topic, search and date settings.
2. Under **Destination**, give the connection a recognizable name. Choose an app and paste its webhook URL. For your own HTTP receiver, choose **Custom**.
3. Under **Filters**, choose which articles to send. Leave the filters empty to receive all new articles. Check the match count against the articles currently loaded in the reader.
4. Under **Delivery**, choose **Instant** and **Only new articles** for a first test. You can also include the latest 5 or 10 matches when verification completes.
5. Under **Payload**, review the template and preview. Choose **Create connection**. CSBuddy sends a verification request to your destination.
6. Find the six-digit code in the destination message or request body. Paste it into **Verification code** and choose **Verify** within 10 minutes. If the code expires, edit and save the pending connection to request another one.
7. Choose **Test webhook** and check **History**. A successful request shows a 2xx status. The test uses a recent match when available and a sample article otherwise.
8. Choose **Download backup** before leaving this tab. Keep this file private.

### Test before saving

In **Payload**, open **Test before saving** and choose **Send test**. A new or changed destination receives a verification code first. Enter the code and choose **Verify & send test**. An active connection with unchanged routing can send directly. A test can trigger real messages and downstream automations.

CSBuddy sends one recent matching article or an example using the unsaved settings. An HTTP success indicates acceptance by the receiver. Check the destination to verify the final layout. Draft tests do not create a saved connection, enter queued history or schedule retries. Closing the draft cannot recall a message.

Choose **Create connection** or **Save changes** to keep the configuration. A verified draft for the same destination can be saved without a second challenge during its ten-minute window. After five incorrect attempts, expiration, a service restart or a destination change, use **Restart verification**. The standard save-first flow remains available.

On activation, download a private backup. **Done** returns to your cards. For a webhook, **Test webhook** queues another message using the saved configuration.

### Destination settings

Use a public HTTPS URL on port 443. The service resolves a public IPv4 address and sends the request directly. Redirects, embedded URL credentials and private network addresses are rejected. The local demo has one [explicit exception](#run-locally).

| Destination     | Default body                                                 |
| --------------- | ------------------------------------------------------------ |
| Custom          | JSON with the event, delivery ID and article array           |
| Discord         | JSON with linked embeds and mention parsing disabled         |
| Telegram        | Linked titles, source names and a single-post article button |
| Slack           | Block Kit sections with a text fallback                      |
| n8n             | JSON with `articles` and `count`                             |
| Make and Zapier | JSON with an `items` array                                   |
| Gotify          | JSON with the connection name, message and priority 5        |
| ntfy            | Plain text with titles and links                             |

Choosing a different app replaces the template and body format. Pick the app before customizing your template.

**Advanced HTTP settings** accepts POST, PUT or PATCH. The timeout defaults to 10 seconds and accepts 3–15 seconds. Enter headers as a JSON object with printable ASCII string values. Supported names are `Authorization`, `API-Key` and custom `X-*` headers. For example, a receiver that expects a bearer token can use the following configuration.

```json
{
  "Authorization": "Bearer YOUR_RECEIVER_TOKEN",
  "X-Workflow": "engineering-news"
}
```

The receiver token belongs to your destination. Keep the CSBuddy management key separate. CSBuddy masks the stored URL, headers and signing secret when you edit a connection. Empty fields keep their existing values for the same URL. Re-enter credentials for a new URL.

**Changing the URL, method or headers clears the queue and history and requires verification again.** Duplicating a connection lets you try another destination while keeping the original.

### Receiving verification requests

A custom JSON receiver sees a request like this before regular deliveries begin.

```json
{
  "event": "webhook.verification",
  "challenge": "042817"
}
```

Preserve leading zeroes. Return a 2xx response and make the code available to the person setting up the connection. In an automation workflow, branch on the event before processing articles. Verification and recovery use their own body formats. Form receivers get a `challenge` field and text receivers get a readable message.

## Choose articles

**Use current filters** copies the reader selection. **From a view** applies a preset or saved view. These are snapshots. Read status and bookmarks stay in the browser. Editing a saved view later leaves the connection’s stored filters in place.

| Control | Matching rule |
| --- | --- |
| Topics and sources | Any selected topic and any selected source must match when both groups are populated. Each list accepts up to 24 entries. |
| Excluded sources | A matching source always excludes the article. |
| Search words | All normalized words must appear across the selected fields. |
| Include keywords or phrases | Separate alternatives with commas. Enable **Require all included phrases** to require every entry. |
| Exclude keywords or phrases | Any matching entry excludes the article. |
| Text fields | Choose at least one of title, summary, source name and topic. Matching ignores case and normalizes punctuation and accents. |
| Maximum age | Use 0 for any age or 1–720 hours measured from publication when the article is evaluated. |

For example, select **Engineering Publications**, enter `rust, go` under **Include** and `hiring, sponsored` under **Exclude**. Leave **Require all included phrases** off. An article titled _Building a database in Rust_ qualifies. _Hiring Go developers_ is excluded.

### Most Read

In **Filters → Article selection**, choose **Most Read · Last 24 hours** or **Most Read · Last 7 days**. Set **Top articles** to a number from 1 to 50. Starting from the reader’s Most Read tab or applying a saved Most Read view also carries over the period.

CSBuddy ranks articles by opens in the selected period. The first website detail view or tracked publisher open per article and browser in a 30-minute window counts. Telegram and Discord redirects use a separate article cookie for the same duration. Shares and saves do not affect the order. A post needs at least one open. Topic, source, keyword and age filters apply before the limit. For example, a week-old article opened today can appear in the 24-hour ranking if you leave **Maximum age** at 0.

- **Personal feed** lists the current top matches. A reader that sorts by publication date may display them in another order.
- **Scheduled webhook** sends the top matches at each scheduled time. The same article can appear in consecutive digests. Empty rankings produce no message. Interval schedules start when the connection is activated, edited or resumed.
- **Instant** checks the top matches each minute outside quiet hours. It sends the initial matches individually, then sends each newly qualifying URL once while its record is retained. The new-article backfill setting does not apply.

The editor checks a sample of up to 24 ranked articles. The service filters the full ranking. For a quick start, search **Recipes** for `Most Read` and select **Most Read Daily → Use as RSS** or **Telegram Most Read**.

For the management API, set `mostRead` to `"24h"` or `"7d"` and `limit` to the desired result count. Omit `mostRead` or use an empty string for the standard new-article mode. The independent `hours` field limits publication age.

## Schedule deliveries

The following timing rules cover new articles. [Most Read](#most-read) uses the same schedule choices with a fresh ranking at delivery time.

| Schedule | When CSBuddy queues a request |
| --- | --- |
| Instant | One article per request after the RSS worker discovers it. The delay from publication depends on the source refresh interval. |
| 15 minutes, Hourly, 6 hours | The interval starts with the first waiting match. |
| Custom | Choose an interval of 1–10,080 minutes. |
| Daily or Weekly | Choose a local time, time zone and, for weekly delivery, a weekday. |

Digest requests contain up to 1–50 articles each, with a default of 10. A large batch can produce multiple requests. Empty periods produce no digest. **Quiet hours** defer new batches. Enter both times, for example 23:00 to 08:00 in `Europe/Istanbul`. Tests and retries already in the queue can still run during quiet hours.

## Customize the payload

Select **Custom template** to choose **JSON**, **Text** or **Form**. Use **Insert variable** to insert a placeholder at the cursor. The preview uses matching articles loaded in the reader or a sample when none match.

For a single article, this JSON template maps CSBuddy fields to a custom receiver.

```json
{
  "event": "{{event}}",
  "id": "{{deliveryId}}",
  "headline": "{{title}}",
  "link": "{{url}}",
  "publisher": "{{source}}",
  "published": "{{publishedAt}}"
}
```

For a digest, use the whole article array. A placeholder occupying an entire JSON value preserves its type. The following template produces a numeric length and an array of objects.

```json
{
  "batch": "{{deliveryId}}",
  "length": "{{count}}",
  "items": "{{articles}}"
}
```

For **Text**, write plain text such as `{{title}} — {{url}}`. For **Form**, enter a flat JSON object such as `{"message":"{{message}}"}`. CSBuddy URL-encodes its fields.

| Variable | Value |
| --- | --- |
| `{{event}}` | `rss.article.created`, `rss.digest` or `rss.test` |
| `{{deliveryId}}`, `{{timestamp}}` | Stable delivery ID and time the payload was queued |
| `{{connectionName}}` | Name chosen in the editor |
| `{{articles}}`, `{{count}}` | All articles in this request and their count |
| `{{message}}` | All titles and URLs separated by blank lines |
| `{{title}}`, `{{url}}`, `{{summary}}` | First article’s headline, original URL and summary |
| `{{opens}}` | First article’s opens during the chosen Most Read period, or 0 without a count |
| `{{articleId}}` | First article’s URL |
| `{{source}}`, `{{sourceUrl}}`, `{{topic}}` | First publisher’s name, URL and topic |
| `{{publishedAt}}`, `{{discoveredAt}}` | First article’s publication and discovery timestamps |

Inside `{{articles}}`, each object has `title`, `url`, `summary`, `published`, `discoveredAt` and a nested `source` with `name`, `url` and `topic`. For tests and historical matches, the service generates the discovery timestamp when it selects the article.

### Processing deliveries

Use the `X-CSBuddy-Delivery` header to recognize retries. A receiver can accept a request and lose the response, so store processed delivery IDs before repeating any downstream action. For new articles and Instant Most Read, CSBuddy tracks article URLs per connection to suppress repeats. Scheduled Most Read digests can include a previously delivered article.

If you set an HMAC signing secret, CSBuddy adds `X-CSBuddy-Signature`. Compute HMAC-SHA256 over the exact received body using the shared secret, encode the digest as lowercase hexadecimal and prefix it with `sha256=`. Compare against the header before parsing or reformatting the body. The signature covers the final body including any appended unsubscribe text.

## Manage existing connections

Return to [RSS](/rss) in the same browser profile on the same CSBuddy site and open **Connections**. The drawer checks the current session and any legacy keys stored in this browser. For example, to change a Telegram digest from daily to weekly, find its card, choose **Edit → Delivery**, select the weekly schedule and day, then continue to **Payload → Save changes**. Changing only the schedule keeps the existing destination verified.

| Action | When to use it |
| --- | --- |
| Edit | Reopen the creation wizard with the current settings. Changing the destination can require verification again. |
| More actions → Duplicate | Start a separate draft with copied settings. Supply the destination and credentials again. Saving creates an independent connection with its own key. |
| More actions → Share recipe | Review and copy reusable settings without granting management access. |
| More actions → Export connection | Download the private management key if it is available in this tab or legacy storage. A paired session alone cannot export it. |
| More actions → Forget on this device | Remove this session’s access and the local key after confirmation. Save a backup first. Delivery continues and other devices keep access. |
| Pause / Resume | Temporarily suspend delivery or resume a paused connection. See [deadlines](#connection-lifecycle) before a long pause. |
| Test webhook | Send a test using the saved settings of an active webhook. |
| History / Retry | Inspect recent attempts and resend a retained failed request on an active connection. [Delivery history](#check-delivery-history) explains which payload is sent. |
| Access & recovery → Copy pairing link | Authorize another browser with a single-use link valid for five minutes. |
| Access & recovery → Rotate key | Replace the management key. Download a fresh backup and authorize other devices again. |
| Access & recovery → Delete | Confirm permanent removal for all devices, including queued work and history. |

### How the browser remembers connections

Hosted creation returns an ID and random 256-bit management key. Download the backup before closing this tab. A passkey adds a second factor.

```json
{ "id": "CONNECTION_ID", "token": "MANAGEMENT_KEY" }
```

The browser uses an HttpOnly, SameSite=Strict session cookie with a 30-minute idle limit and 12-hour lifetime. HTTPS deployments also use Secure and the __Host- prefix. A request token protects changes. New management keys stay in tab memory for export. Older localStorage keys can still be imported. Download and verify your backup before confirming removal of legacy keys.

```mermaid
flowchart TD
  A["Open Connections"] --> B["Read session grants"]
  B --> C["Request each connection through the auth gateway"]
  C --> D{"Is access valid?"}
  D -->|Yes| E["Show settings and management actions"]
  D -->|No| F["Deny access to this connection"]
  F --> G["Import a current key or recover access"]
```

If a card is missing, first check the site address and browser profile. Different domains, ports and browser profiles have separate storage. A temporary service failure can also hide a card. Try again before creating a duplicate.

### Access and delivery scenarios

These examples assume an active, healthy webhook unless a state change is listed. The [connection lifecycle](#connection-lifecycle) still applies.

| What changed | Management access | Webhook delivery |
| --- | --- | --- |
| Closed the browser or returned weeks later | Import a backup if the session expired | Continues on the server |
| Opened another browser or phone | [Import the key](#recover-access) on that device | Continues |
| Cleared site data or ended a private browsing session | Restore access from a saved key or eligible webhook | Continues |
| Paused the connection | Available until removal | Paused. Personal feed requests return HTTP 503. |
| Rotated the key or completed webhook recovery | Only the replacement key works | Continues |
| Deleted the connection | Revoked on every device | Stops permanently |

## Connection health

Cards show the last successful delivery, the latest attempt if different, and retained counts. Hover over a relative time for the exact local timestamp. Legacy deliveries may lack an attempt timestamp.

| Badge | Meaning |
| --- | --- |
| Pending | Verification is required. |
| Idle / Queued | No recorded attempt yet in retained history. Queued means a delivery is waiting. |
| Healthy | Recent delivery evidence indicates success. |
| Degraded | The latest attempt or newest delivery failed. Inspect the HTTP hint and next retry time. |
| Failed | Delivery errors triggered an automatic pause. Correct the destination before resuming. |
| Paused / Stopped | Manually paused or stopped by the recipient. |
| Active | A standalone feed is available to its readers. |

## Check delivery history

Open **History** to see up to 30 recent requests with status, HTTP result, duration and attempt count. Completed requests remain in history for seven days. The counters reflect retained records.

| Result | What happens next |
| --- | --- |
| 2xx | Success clears the consecutive failure count and failure deadline. |
| 401, 403, 404, 410 | Delivery pauses immediately. Check destination credentials and whether the URL still exists. |
| 429, 5xx or network failure | CSBuddy retries after 1 minute, 5 minutes, 30 minutes, 2 hours and 12 hours. A longer valid `Retry-After` can extend a delay up to 24 hours. |
| Redirect or other HTTP error | The request fails. Check the final endpoint URL, method and template. |

Use **Retry** on an active connection to submit a failed delivery again when a stored body exists. The queued body and delivery ID stay the same. Use **Test webhook** to try the current template after edits.

The service limits bodies to 256 KiB, tests to 10 per connection per hour and dispatch attempts to 500 per connection per 24 hours. A destination hostname shares a limit of 120 attempts per minute. Oversized digests split into smaller requests. A single oversized article records 413 locally. Omit summaries or shorten the template and test again.

## Publisher restrictions

CSBuddy carries publisher excerpts by default. Source-specific rules can shorten or omit a summary, including in custom JSON, Most Read and personal feeds. An optional `author` is the display name supplied by the feed. Use the title when `summary` is empty. A withdrawal can change a waiting digest. Refresh stored results and review [reuse terms](https://csbuddy.dev/terms).

## Connection lifecycle

The drawer shows the reason and scheduled removal time in your browser’s local time. The service checks deadlines at startup and once a minute. Removal deletes the connection, its waiting articles and its delivery history.

| State | Deadline and action |
| --- | --- |
| Pending | Verify within 24 hours of creation or a destination change. Requesting another code while pending keeps the existing deadline. |
| Active and healthy | No expiry. A period with no matching articles is fine. |
| Failing | Removal requires both 20 consecutive failed attempts and 30 days from the first of those failures. A success resets the count and timestamp. |
| Automatically paused | Twenty consecutive failed attempts or a listed permanent error pause delivery. An immediate pause below 20 attempts has no failure expiry. **Resume** starts a fresh delivery attempt sequence. |
| Manually paused | Removal after 90 days. **Resume** clears the manual deadline. Queued work remains, while discoveries during the pause are skipped. |
| Stopped by recipient | Removal after 90 days. Restarting requires saving and verifying the destination again. |

## Recover access

Protect your backup as a password. Under **Access & recovery → Security & devices**, add a passkey, inspect recent activity, issue a 30-day read-only token or revoke other sessions and API tokens. Keep the one-time backup code separate. Losing the passkey requires both the management key and that code. Recovery rotates the key and removes the passkey. Save another backup and enroll again. Without a passkey, sensitive changes can require the original management key after five minutes.

### Transfer a connection to another device

1. Choose **Access & recovery → Copy pairing link** on the original device. It expires after five minutes and works once.
2. Open the private link in the other browser. The drawer opens with **Import connection** filled in. Alternatively, open **Import → Import connection** and paste the full link or `ID.key` into that field.
3. Choose **Import**. Pairing grants a session. The original management key remains in your offline backup.

Keep the link out of public channels. A personal feed URL grants reading access only and cannot replace this link.

### Restore a browser backup

Choose **Download private recovery backup** to save the keys available in this tab as plaintext JSON. A session alone cannot export a key. If any connection lacks a key, the combined download stops. Use **More actions → Export connection** for each connection whose key is still available. Use a previously saved backup or rotate the key while authorized. A backup cannot recreate deleted connections.

```json
{
  "version": 1,
  "connections": {
    "FIRST_ID": "FIRST_KEY",
    "SECOND_ID": "SECOND_KEY"
  }
}
```

Choose **Import → Import backup** or drop the JSON file onto the upload area. Use a trusted version 1 backup up to 1 MiB. Malformed files are rejected before requests are sent. Keys are verified against this CSBuddy instance in groups of five. Verified entries merge with the browser’s existing keys. Expired, deleted or unavailable connections are skipped and reported. Retry after service interruptions.

To restore only one entry, paste the actual `FIRST_ID.FIRST_KEY` into **Import connection**. To transfer one connection, choose **More actions → Export connection** on its card.

### Recover with a webhook

This option starts disabled, including after migration or a destination change. Enable it under **Security & devices** only for a private receiver. Anyone who knows the original URL and can read its messages could take control. Adding a passkey disables this option.

1. Choose **Import → Recover with webhook**, enter the complete original webhook URL and choose **Send recovery code**.
2. Each matching active or paused webhook receives a separate single-use code. Look for `webhook.recovery` in JSON workflows.
3. Enter the code for the desired connection within 10 minutes and choose **Recover connection**.

Telegram and standalone personal feeds require a saved management key, link or backup. CSBuddy never sends a recovery code to a Telegram chat. A bot token and chat ID cannot restore management access.

To revoke a shared key, choose **Access & recovery → Rotate key**. Both rotation and successful webhook recovery invalidate earlier links and backup entries for that connection. Save a fresh backup and import the new link on your other devices.

Recovery allows three requests per destination per hour. Requesting another code replaces the previous code. If you lose both the key and access to the destination, CSBuddy has no account or email address to use for recovery.

## Stop deliveries

**Pause** temporarily holds deliveries. **Access & recovery → Delete** permanently removes the connection and history after confirmation.

A recipient can follow the link in `X-CSBuddy-Unsubscribe` or `List-Unsubscribe`. The standard Discord, Slack, Gotify and ntfy messages also display the link. Choose **Unsubscribe** to confirm. Opening the link alone has no effect. Confirmation cancels queued work and stops future deliveries. An HTTP request already sent can still arrive. The recipient link grants only this stop action.

## Use a browser agent

Choose **Ask AI** on the RSS page in a WebMCP browser. Enable private Connections tools there to inspect or manage saved connections until you leave RSS. Each private request still requires confirmation. The [Connections tool guide](agent-access.md#browser-tools-for-rss-connections) explains recipe lookup, sample payloads, filter checks, drafts, delivery diagnostics and confirmed actions. A draft opens this same editor. You enter the destination and verification code and save it yourself. Keep recovery keys and feed URLs out of prompts.

## How Connections works

A connection is a saved set of rules. Creating one adds a record to a shared service. It does not start another RSS crawler, allocate a process or keep a socket open to the destination. The browser can close as soon as setup is complete. The service makes a separate HTTP request for each verification, test or scheduled delivery.

The default [Compose deployment](../compose.yaml) separates authentication, matching, credential handling and Private sync. Only the app is public.

```mermaid
flowchart TD
  Publishers[Publisher feeds] --> Worker[RSS worker]
  Worker --> Snapshot[Current publication]
  Worker --> Events[New article events]
  Events --> Match[Match active webhooks]
  Match --> Wait[Wait for schedule]
  Wait --> Queue[Delivery queue]
  Queue --> App[Destination app]
  Snapshot --> Select[Select matching articles]
  Counts[Anonymous opens] --> Rank[Rank matching articles]
  Events --> Rank
  Rank -->|Current top matches| Select
  Rank -->|When due| Queue
  Reader[Feed reader] -->|GET| Select
  Select -->|RSS, Atom or JSON| Reader
```

| Service | Responsibility | Persistent data |
| --- | --- | --- |
| `app` | Serves the drawer and proxies management, sync and feed requests. | Reads the shared catalog. |
| `worker` | Fetches publisher feeds, builds the reader’s current article list and records discoveries. | Writes `/storage/csbuddy.sqlite`. |
| `webhooks` | Matches events, schedules work and serves personal feeds. | Encrypted configuration and queue. |
| `connections-auth` | Sessions, passkeys, pairing, CSRF and scopes. | Encrypted grants and keyed token indexes. |
| `connections-delivery` | Opens browser credential packets and sends requests. | Encrypted destination records. |
| `vault-sync` | Checks signed Private requests and leases. | Opaque snapshots and public metadata. |

The [Most Read scheduler](../webhooks/most-read.ts) uses the same [ranking query](../shared/rss/ranking.ts) as the reader. Hosted reads the app’s counter database through the read-only `outbound-data` mount. Direct runs should point `CSBUDDY_OUTBOUND_DB` at the same file in both processes. If the file is unavailable, scheduled work retries and ranked feeds return HTTP 503 once cached results expire.

The distinction between **publication** and **discovery** matters. A publisher might date a post Monday, but CSBuddy might first discover it Tuesday. The webhook sees a new event on Tuesday. A maximum-age filter still compares the article’s publication time with the time of evaluation. Editing the title of an already known URL does not by itself create another discovery.

### From verification to the first new article

1. The [management API](#management-api) accepts the editor configuration. For a new webhook, the service validates the destination and sends a challenge. A successful HTTP response means the destination accepted the challenge. The connection remains pending until the user supplies the code. A verified draft can satisfy this step on save.
2. Activation records the latest event sequence as the connection’s starting point. With **Only new articles**, events at or before that point are skipped. With backfill enabled, the service also takes up to 5 or 10 matches from the current publication and places them in the waiting list. These articles follow the configured delivery schedule.
3. The [RSS publisher](../worker/rss/store.ts) commits the publication and new URL entries in `rss_events` together. Each event contains a sequence number, URL, article snapshot and discovery timestamp. During publication the worker drops events with missing publication dates and those at or beyond the 30-day cutoff. An event may outlive its place in the 20-post feed window.
4. The [matcher](../webhooks/store.ts) first looks up connections by selected source. When no sources are selected it uses topics, or a catch-all entry if both are empty. It then evaluates the [full filter](#choose-articles), including exclusions and age. Selecting a source does not bypass a topic constraint.
5. A match creates an `items` row keyed by connection ID and article URL. The same article can go to several destinations. Two rules on one connection cannot enqueue the same URL twice while that row exists.

One ingestion transaction reads at most 50 events and examines at most 500 candidate connections. If a single article matches a widely followed topic, the service saves the last candidate ID alongside its event progress. The next pass continues with the remaining candidates. The checkpoint and matching rows commit together, so a restart cannot advance that checkpoint past unsaved matches.

### Why a feed and a webhook can differ

A personal feed is a view of the latest publication. On each read, the [feed handler](../webhooks/feeds.ts) validates the read token and connection status, checks the read budget and selects up to 50 matching posts in reader order. A standalone feed has no webhook routing entry. A combined connection uses the same filters for both paths.

The service caches up to 128 selections in memory for 60 seconds each. A different stored configuration or publication version produces a new cache key. The service serializes the selection into the requested format and hashes the response body for its ETag. Conditional reads count toward the read budget even when they return 304.

| Situation | Personal feed | Webhook |
| --- | --- | --- |
| A matching post predates activation | Can appear immediately. | Requires backfill to include it at activation. |
| Quiet hours are in effect | A reader can still fetch new matches. | Waiting articles stay in the scheduler. |
| A filter changes | The next read uses the new selection. | Future matches use the new filter. Previously accepted items can still be sent. |
| A connection resumes after a pause | The next read can include posts from the pause. | Discovery restarts from the latest sequence. Work queued before the pause can continue. |

## Inside the delivery queue

A waiting article, a delivery and an HTTP attempt are different units. A digest can combine many articles into one delivery. A delivery can require several attempts. **History** shows deliveries, so an article waiting for its scheduled time may have no history entry yet.

### A worked example

Suppose a verified connection uses **15 minutes**, a digest limit of 10, no quiet hours and a JSON template with `{{articles}}`. Its personal feed is enabled. All times below are in the same time zone.

| Time | What happens |
| --- | --- |
| 09:00 | Activation records sequence 420. A matching article already in the publication can appear in the feed. With backfill off it creates no delivery. |
| 09:07 | Event 421 matches. The first waiting item starts the 15-minute interval. |
| 09:11 | Event 422 fails an exclusion rule. It adds no item and does not restart the timer. |
| 09:18 | Event 423 matches. A reader polling now can see both new matches. |
| Around 09:22 | The scheduler can render one digest with events 421 and 423 and assign it a delivery ID. |
| 09:22 | Suppose the receiver returns 429 with `Retry-After: 120`. The first retry waits at least two minutes because the receiver requested longer than the one-minute default. |
| 09:24 or later | A 204 response completes the same delivery. History shows one delivery with two attempts. |

The times illustrate eligibility. Source refresh, scheduler wakeups, rate limits and network latency affect the actual arrival time.

### Batching and concurrency

The scheduler checks up to 100 due connections per pass. For new articles it considers the oldest waiting item first. Most Read uses a persistent timer to select a new ranking even when no articles have been discovered. If the schedule or quiet hours prevent a batch, the service checks again at the next minute boundary. Instant uses one item. Other schedules take up to the configured digest limit. **Per article** and **Form** payload styles split a batch into individual requests. Oversized batches split recursively until they fit or a single item fails the size check.

Rendering and removing the waiting article bodies happen in one transaction. The URL rows remain for duplicate suppression. Cleanup removes consumed rows once they are more than 30 days old, measured from insertion. This window is separate from the seven-day delivery history.

The service can dispatch four requests concurrently, with at most one in flight per connection. It selects eligible jobs by due time. A later delivery can therefore arrive before an earlier one waiting for a retry. A local quota delay moves the due time to the quota reset without counting an HTTP attempt. A remote 429 counts as an attempt.

### Retries and receiver behavior

```mermaid
flowchart TD
  Pending[Pending delivery] -->|Quota available| Sending[Sending]
  Sending -->|2xx| Success[Success]
  Sending -->|Transient error with retries left| Pending
  Sending -->|Other error or retries exhausted| Failed[Failed]
  Sending -->|Service restarts| Pending
  Failed -->|Manual retry with stored body| Pending
```

The service stores the rendered body, format and notification headers before dispatch. At send time it applies destination settings, unsubscribe information and the optional signature. See [Processing deliveries](#processing-deliveries) for the receiver contract and [Check delivery history](#check-delivery-history) for the retry intervals.

A retryable failure allows up to five automatic retries after the first attempt. A pause can interrupt that sequence. On startup the service returns interrupted `sending` rows to `pending`. If the destination processed a request just before a timeout or restart, it can receive that ID again. Use `X-CSBuddy-Delivery` as an idempotency key and return success for an already completed operation. Where possible, commit the ID and the local business change in the same transaction.

A manual retry resets the attempt counter and reuses the stored payload and ID. A local 413 has no stored body to resend. Shorten the template and send a new test instead.

### What happens to queued work after an edit

| Action | Effect on existing work |
| --- | --- |
| Change filters, schedule or template only | Waiting articles remain. The scheduler uses the updated settings when forming the next batch. Already rendered deliveries retain their saved payload. |
| Change routing | Saving clears waiting items and delivery history for that connection, including queued retries. The destination must be verified again unless a matching draft already passed verification. |
| Pause | Blocks new dispatches and matching. A request already sent may still reach its destination. |
| Recipient unsubscribes | Clears waiting items and pending or sending records. Completed history remains subject to retention. |
| Delete | Removes the connection and dependent records. Previously accepted messages remain at the destination. |

Routing changes include the provider, URL, HTTP method, custom headers, forum settings, tags, thread, Telegram chat or Telegram topic. To keep the previous destination’s history while trying a different one, use **Duplicate** and configure a separate connection.

## Operating the service

Run one delivery service per connections volume. The [service loop](../webhooks/main.ts) sleeps for 10 milliseconds after a busy pass and 1.5 seconds after an idle pass or an exception. Each pass waits for its dispatches to finish. These delays are separate from publisher refresh times and delivery schedules.

### Stored data and access

The service uses SQLite in WAL mode. In Compose the writable directory is `/connections`. A direct Bun run uses `.storage/webhooks` unless `WEBHOOK_STORAGE` overrides it.

| Record | What the service keeps |
| --- | --- |
| Connection | Keyed index over the authorization digest, encrypted configuration, state, activation cursor and lifecycle timestamps. |
| Personal feed | Separate read-token digest for lookup and an encrypted copy for authenticated retrieval. Rotating a feed token leaves management access intact. |
| Waiting item | Connection ID, keyed URL index, insertion time and encrypted article until consumed. |
| Delivery | Encrypted request data when available, delivery ID, status, attempt count, due time and most recent result. |
| Draft verification | Temporary in-memory proof bound to the destination. After a restart, start verification again for an unsaved draft. |

The [storage layer](../security/box.ts) wraps separate record keys with each service's 32-byte key. AES-256-GCM authenticates the owner, record purpose and ID. Operational metadata remains visible. Keep key backups separate from SQLite backups. See [deployment and recovery](maintenance.md#deployment).

### Check the queue without sending a test

From the repository root on a running Compose instance, inspect the internal service using the following read-only commands. Keep these endpoints private.

```sh
docker compose ps
docker compose exec -T webhooks bun -e 'console.log((await fetch("http://127.0.0.1:4318/health")).status)'
docker compose exec -T webhooks bun -e 'console.log(await (await fetch("http://127.0.0.1:4318/internal/metrics")).json())'
```

A 204 from `/health` means the last completed queue pass was less than a minute ago. A 503 can occur before the first pass or after the loop stops making progress. Check source freshness and delivery outcomes separately.

- **Discovery** — Compare `worker.heartbeat` with `now` in milliseconds. If the worker record is missing or stale, check `docker compose logs worker` and the reader’s latest publication.
- **Queue** — `queue.depth` counts pending and sending deliveries. `oldestAgeMs` measures age since creation, including time intentionally spent waiting for a retry. It is null for an empty queue. Articles waiting for a digest are outside this count.
- **Attempts** — `total` and `providers` aggregate the current hourly bucket and the preceding 23 buckets. A retry adds another attempt. A failed attempt followed by success contributes to both the error count and the retry count. Rates and mean duration can be null when there are no attempts.
- **Capacity** — `databaseBytes` measures SQLite pages. `webhookProcessRssBytes` measures resident process memory. Neither value counts articles. See the [metrics implementation](../webhooks/metrics.ts) for the exact queries.

### Diagnose a missing delivery

| Symptom | What to check first |
| --- | --- |
| The drawer cannot reach Connections | Check the app’s `WEBHOOK_SERVICE` setting and service health. The management proxy returns 503 when disabled or offline. |
| A test succeeds but normal deliveries never start | Check activation time, source freshness, exclusions and quiet hours. A test can use sample data even when no real article matches. |
| An article appears in the feed but History is empty | Compare discovery with activation, then check the first waiting match and schedule. The article may predate activation or still be waiting for a batch. |
| A delivery stays pending | Inspect its next due time and last HTTP result. Local quotas, an earlier in-flight request or a remote retry delay can defer dispatch. |
| A private feed returns 503 | A paused connection sets `Retry-After: 3600`. Also check service reachability and whether the worker database is available. |
| A receiver reports duplicates | Compare delivery IDs before article titles. Repeated IDs indicate repeated attempts of the same delivery. Different connections or a new test can send the same article under different IDs. |

## Management API

Open **RSS Connections** in the [API reference](https://csbuddy.dev/api-reference) or import the [OpenAPI document](https://csbuddy.dev/openapi.json). The create example makes a real personal feed when submitted on an enabled instance. Use disposable test data. Creation, recovery and recipient unsubscribe work without a management key. The separate `GET /feeds/{filename}` route takes the private read token with its file extension and needs no management headers.

Use the base path `/api/v1/rss/connections` on your CSBuddy instance. Every request requires `X-CSBuddy: connections`. Send JSON request bodies and use `Authorization: Bearer <management-key>` for connection management. The IDs below identify individual connections.

| Method and path relative to the base | Purpose |
| --- | --- |
| `POST` to the base | Create with the full editor configuration. For a standalone feed set `feedOnly` to true and `url` to an empty string. Save the returned `id` and `token`. |
| `GET /{id}` | Read configuration, state, deadline, counters and recent deliveries. URL, headers and signing secret are masked. |
| `PATCH /{id}` | Submit the complete edited configuration. Blank secret fields retain stored values for the same destination. |
| `POST /{id}/verify` | Send `{"code":"042817"}` using your actual verification code. |
| `POST /{id}/test`, `/pause`, `/resume`, `/rotate` | Send `{}` to the chosen action. Rotation returns the replacement token. |
| `POST /{id}/rotate-feed` | Enable or replace all three read URLs on an active connection. Retrieve `feedToken` from the authenticated GET. |
| `POST /{id}/disable-feed` | Revoke feed URLs on a webhook connection. Delete a standalone feed to revoke it permanently. |
| `POST /{id}/retry` | Send `{"delivery":"DELIVERY_ID"}` for a failed request. |
| `POST /{id}/webhook-recovery` | Send `{"enabled":true}` to opt in on eligible receivers. |
| `POST /recover` | For opted-in receivers, send `{"url":"WEBHOOK_URL"}` and then the same object with a code. |
| `POST /{id}/unsubscribe` | Send the stop token as `{"token":"STOP_TOKEN"}`. |
| `DELETE /{id}` | Delete the connection and its records. |

For draft tests, submit the full create or edit body with `preview` set to `start`. If the response includes a private `draftId`, repeat the request with `preview` set to `send`, that ID and the six-digit `draftCode`. A test response contains `sent` and `code`. To save, omit `preview` and `draftCode` and include the verified `draftId`. Existing connection edits require their management key throughout.

## Run locally

After installing the project dependencies, run these commands from the repository root.

```sh
bun run build:catalog
CONNECTIONS_FIXTURE=1 bun run dev:connections
```

The fixture creates a temporary publication with 100 posts and skips live feed polling. Omit `CONNECTIONS_FIXTURE=1` to start the live RSS loop against your configured worker store. The demo provisions its own temporary Connections stores unless you supply `WEBHOOK_STORAGE`. Use a separate empty directory for repeat visits. The local inbox always resets on restart.

1. Open [the local RSS reader](http://127.0.0.1:3010/rss) and choose **Connections → New connection → Continue with Hosted → Use local receiver**. Leave the sample destination in place.
2. In **Payload**, open **Test before saving** and select **Send test**. Read the six-digit `challenge` in the [local inbox](http://127.0.0.1:4319/inbox).
3. Enter the code in **Draft verification code** and select **Verify & send test**. Check for **Test delivered**, then choose **Create connection**.
4. Once the connection is active, choose **Test webhook**. Refresh the inbox and check the delivered body. A successful local delivery returns HTTP 204.

Only demo mode accepts this loopback destination. The receiver keeps the last ten messages in memory. The fixture controls the RSS input. A real webhook URL can still trigger an external action.

### Docker Compose

Run `docker compose up -d --build` from the repository root. The default [compose.yaml](../compose.yaml) starts the public app, worker and internal services with Connections enabled. Set `NEXT_PUBLIC_SITE_URL` to your public reader origin before building so unsubscribe links open on your instance. Route the proxy to `app:3000` and keep `webhooks:4318` private. Use the [local Docker preview](../README.md#run-locally) if you have no proxy.

Preserve all service volumes and protect key backups separately. See [deployment and recovery](maintenance.md#deployment) for migration details.
