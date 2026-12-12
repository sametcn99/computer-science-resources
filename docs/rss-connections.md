# RSS Connections

Choose a personal feed to read matching articles in a feed reader, a webhook to send them to an app, or enable both on a verified webhook connection. CSBuddy checks feeds on the server, so deliveries continue after you close the browser. You can create several connections with different destinations, filters and schedules. Each has its own management key. You can use them without an account or OAuth.

[Personal feeds](#personal-feeds) · [Recipes](#automation-recipes) · [Webhook setup](#create-a-connection) · [Filters](#choose-articles) · [Schedules](#schedule-deliveries) · [Templates](#customize-the-payload) · [Manage connections](#manage-existing-connections) · [History](#check-delivery-history) · [Lifecycle](#connection-lifecycle) · [Recovery](#recover-access) · [Unsubscribe](#stop-deliveries) · [API](#management-api) · [Local setup](#run-locally)

Open **RSS → Connections**. A browser with saved management keys starts on **My connections**. A new browser starts on **Recipes**. Choose **Import** for backup files, management links and webhook recovery.

When you have unsaved edits, clicking outside the Connections drawer, pressing Escape, closing it with × or choosing **Cancel** in the first step asks for confirmation. Dismiss the prompt to keep editing. Moving between steps keeps your changes.

## Personal feeds

1. Open **RSS → Connections → New connection** and select **Personal feed**. Enter a name that you are comfortable sharing with readers.
2. Choose **Next**, set your filters and select **Create feed**. No destination URL or verification code is required.
3. Save the private recovery link and choose **Done**. Choose **Copy URL** next to **RSS 2.0**, **Atom** or **JSON Feed**. Paste the URL into your reader’s subscription dialog. The reader controls polling. Server-side webhook schedules apply only to outgoing webhooks.
4. Save **Access & recovery → Copy recovery link** separately. A feed-only connection has no webhook for lost-key recovery.

For an existing active webhook, select **More actions → Enable personal feed**. The links share the connection name and filters. Editing filters updates all three formats. **Disable links** removes the read URLs while keeping webhook deliveries active.

| Format        | Path                  | Content type            |
| ------------- | --------------------- | ----------------------- |
| RSS 2.0       | `/feeds/{token}.xml`  | `application/rss+xml`   |
| Atom          | `/feeds/{token}.atom` | `application/atom+xml`  |
| JSON Feed 1.1 | `/feeds/{token}.json` | `application/feed+json` |

Each URL grants read access to the latest 50 matches, including matching articles published before creation. Anyone with a URL can derive the other two formats. The URL contains a separate read token. Keep the management link private. **Rotate links** invalidates all three subscription URLs immediately. Update readers after rotation. Rotating a management key keeps read URLs valid.

Paused subscriptions return HTTP 503 with a one-hour retry interval. Pending, stopped, deleted or revoked links return 404. Clients can send `If-None-Match` with the last ETag for a 304 response when content is unchanged. The three URLs share a 60-read limit per minute. Age-based filtering can take up to one minute to refresh.

## Automation recipes

Open **Recipes**. Search by app, schedule or keyword and filter by Messaging, Automation, Notifications or RSS. Expand **Sample payload** to inspect an example. Select a starting point and review the prefilled settings. General recipes offer **Use as RSS** for a standalone subscription. Choose your destination app or **Personal feed**, customize the filters and save. The suggested schedules below apply to webhooks. Times use the browser’s time zone by default.

| Recipe | Selection | Suggested delivery |
| --- | --- | --- |
| [Telegram Tech Digest](#telegram-setup) | Technical articles from the last seven days | Daily at 09:00 |
| Hacker News Daily | Hacker News, last 24 hours | Daily at 09:00 |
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
6. Save **Access & recovery → Copy recovery link** privately. Telegram messages can be public, so they contain no unsubscribe link and webhook recovery is disabled. Use the management link to pause or delete the connection.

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
8. Open **Access & recovery → Copy recovery link**. Keep this link private. It grants full control of the connection.

### Test before saving

In **Payload**, open **Test before saving** and choose **Send test**. A new or changed destination receives a verification code first. Enter the code and choose **Verify & send test**. An active connection with unchanged routing can send directly. A test can trigger real messages and downstream automations.

CSBuddy sends one recent matching article or an example using the unsaved settings. An HTTP success indicates acceptance by the receiver. Check the destination to verify the final layout. Draft tests do not create a saved connection, enter queued history or schedule retries. Closing the draft cannot recall a message.

Choose **Create connection** or **Save changes** to keep the configuration. A verified draft for the same destination can be saved without a second challenge during its ten-minute window. After five incorrect attempts, expiration, a service restart or a destination change, use **Restart verification**. The standard save-first flow remains available.

On activation, save your recovery link or download a private backup. **Done** returns to your cards. For a webhook, **Test webhook** queues another message using the saved configuration.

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

## Schedule deliveries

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
| `{{articleId}}` | First article’s URL |
| `{{source}}`, `{{sourceUrl}}`, `{{topic}}` | First publisher’s name, URL and topic |
| `{{publishedAt}}`, `{{discoveredAt}}` | First article’s publication and discovery timestamps |

Inside `{{articles}}`, each object has `title`, `url`, `summary`, `published`, `discoveredAt` and a nested `source` with `name`, `url` and `topic`. For tests and historical matches, the service generates the discovery timestamp when it selects the article.

### Processing deliveries

Use the `X-CSBuddy-Delivery` header to recognize retries. A receiver can accept a request and lose the response, so store processed delivery IDs before repeating any downstream action. CSBuddy also tracks article URLs per connection to suppress repeated feed entries.

If you set an HMAC signing secret, CSBuddy adds `X-CSBuddy-Signature`. Compute HMAC-SHA256 over the exact received body using the shared secret, encode the digest as lowercase hexadecimal and prefix it with `sha256=`. Compare against the header before parsing or reformatting the body. The signature covers the final body including any appended unsubscribe text.

## Manage existing connections

Return to [RSS](/rss) in the same browser profile on the same CSBuddy site and open **Connections**. The drawer loads the connections whose management keys this browser remembers. For example, to change a Telegram digest from daily to weekly, find its card, choose **Edit → Delivery**, select the weekly schedule and day, then continue to **Payload → Save changes**. Changing only the schedule keeps the existing destination verified.

| Action | When to use it |
| --- | --- |
| Edit | Reopen the creation wizard with the current settings. Changing the destination can require verification again. |
| More actions → Duplicate | Start a separate draft with copied settings. Supply the destination and credentials again. Saving creates an independent connection with its own key. |
| More actions → Share recipe | Review and copy reusable settings without granting management access. |
| More actions → Export connection | Download the private management key for this connection in the backup format. |
| More actions → Forget on this device | Remove this browser’s key after confirmation. Save a backup first. Delivery continues and other devices keep access. |
| Pause / Resume | Temporarily suspend delivery or resume a paused connection. See [deadlines](#connection-lifecycle) before a long pause. |
| Test webhook | Send a test using the saved settings of an active webhook. |
| History / Retry | Inspect recent attempts and resend a retained failed request on an active connection. [Delivery history](#check-delivery-history) explains which payload is sent. |
| Access & recovery → Copy recovery link | Save full management access or transfer it to another trusted browser. |
| Access & recovery → Rotate key | Replace the management key. Save the new link and update other devices. |
| Access & recovery → Delete | Confirm permanent removal for all devices, including queued work and history. |

### How the browser remembers connections

CSBuddy uses capability-based access. Possession of a connection’s private key grants management access to that connection. Creation returns an ID and a random 256-bit key, represented here by placeholders.

```json
{ "id": "CONNECTION_ID", "token": "MANAGEMENT_KEY" }
```

The browser stores a JSON map under `csbuddy.connections.v1` in localStorage. The service stores a SHA-256 hash of the bearer authorization value for comparison. The drawer refreshes every five seconds while open.

```mermaid
flowchart TD
  A["Open Connections"] --> B["Read local IDs and management keys"]
  B --> C["Request each connection with its bearer key"]
  C --> D{"Does the stored hash match?"}
  D -->|Yes| E["Show settings and management actions"]
  D -->|No| F["Deny access to this connection"]
  F --> G["Import a current key or recover access"]
```

If a card is missing, first check the site address and browser profile. Different domains, ports and browser profiles have separate storage. A temporary service failure can also hide a card. Try again before creating a duplicate.

### Access and delivery scenarios

These examples assume an active, healthy webhook unless a state change is listed. The [connection lifecycle](#connection-lifecycle) still applies.

| What changed | Management access | Webhook delivery |
| --- | --- | --- |
| Closed the browser, restarted the computer or returned weeks later | Available if the browser kept the key | Continues on the server |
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

Use **Retry** on an active connection to submit a failed delivery again. The queued body and delivery ID stay the same. Use **Test webhook** to try the current template after edits.

The service limits bodies to 256 KiB, tests to 10 per connection per hour and dispatch attempts to 500 per connection per 24 hours. A destination hostname shares a limit of 120 attempts per minute. Oversized digests split into smaller requests. A single oversized article records 413 locally. Omit summaries or shorten the template and test again.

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

The browser keeps a management key for each connection. Anyone with the key can change the destination or delete the connection.

### Transfer a connection to another device

1. On the original device, choose **Access & recovery → Copy recovery link**. The link has the form `https://csbuddy.dev/rss#connection=CONNECTION_ID.MANAGEMENT_KEY`.
2. Open the private link in the other browser. The drawer opens with **Import connection** filled in. Alternatively, open **Import → Import connection** and paste the full link or `ID.key` into that field.
3. Choose **Import**. CSBuddy verifies the key before storing it in this browser. Both devices can now manage the same connection.

Keep the link out of public channels. A personal feed URL grants reading access only and cannot replace this link.

### Restore a browser backup

Choose **Download private recovery backup** to save `csbuddy-recovery.json`. This file contains private keys remembered by this browser. It cannot recreate deleted connections. Store it as securely as a password.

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

1. Choose **Import → Recover with webhook**, enter the complete original webhook URL and choose **Send recovery code**.
2. Each matching active or paused webhook receives a separate single-use code. Look for `webhook.recovery` in JSON workflows.
3. Enter the code for the desired connection within 10 minutes and choose **Recover connection**.

Telegram and standalone personal feeds require a saved management key, link or backup. CSBuddy never sends a recovery code to a potentially public Telegram chat. A bot token and chat ID cannot restore management access.

To revoke a shared key, choose **Access & recovery → Rotate key**. Both rotation and successful webhook recovery invalidate earlier links and backup entries for that connection. Save a fresh backup and import the new link on your other devices.

Recovery allows three requests per destination per hour. Requesting another code replaces the previous code. If you lose both the key and access to the destination, CSBuddy has no account or email address to use for recovery.

## Stop deliveries

**Pause** temporarily holds deliveries. **Access & recovery → Delete** permanently removes the connection and history after confirmation.

A recipient can follow the link in `X-CSBuddy-Unsubscribe` or `List-Unsubscribe`. The standard Discord, Slack, Gotify and ntfy messages also display the link. Choose **Unsubscribe** to confirm. Opening the link alone has no effect. Confirmation cancels queued work and stops future deliveries. An HTTP request already sent can still arrive. The recipient link grants only this stop action.

## Use a browser agent

Choose **Ask AI** on the RSS page in a WebMCP browser. The [Connections tool guide](agent-access.md#browser-tools-for-rss-connections) explains recipe lookup, sample payloads, filter checks, drafts, delivery diagnostics and confirmed actions. A draft opens this same editor. You enter the destination and verification code and save it yourself. Keep recovery keys and feed URLs out of prompts.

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
| `POST /recover` | Send `{"url":"WEBHOOK_URL"}` and then the same object with a `code` field. This uses destination verification. |
| `POST /{id}/unsubscribe` | Send the stop token as `{"token":"STOP_TOKEN"}`. |
| `DELETE /{id}` | Delete the connection and its records. |

For draft tests, submit the full create or edit body with `preview` set to `start`. If the response includes a private `draftId`, repeat the request with `preview` set to `send`, that ID and the six-digit `draftCode`. A test response contains `sent` and `code`. To save, omit `preview` and `draftCode` and include the verified `draftId`. Existing connection edits require their management key throughout.

## Run locally

After installing the project dependencies, run these commands from the repository root.

```sh
bun run build:catalog
bun run dev:connections
```

Open [the local RSS reader](http://127.0.0.1:3010/rss), choose **Connections → New connection → Use local receiver** and finish the setup. Refresh [the local inbox](http://127.0.0.1:4319/inbox) after creation to see the verification code and again after **Test webhook** to see the delivered body. The inbox holds the last ten messages in memory. Only demo mode accepts this specific loopback destination.

### Docker Compose

Run `docker compose up -d --build` from the repository root. The default [compose.yaml](../compose.yaml) starts `app`, `worker` and `webhooks` with Connections enabled. Set `NEXT_PUBLIC_SITE_URL` to your public reader origin before building so unsubscribe links open on your instance. Route the proxy to `app:3000` and keep `webhooks:4318` private. Use the [local Docker preview](../README.md#run-locally) if you have no proxy.

The delivery service reads RSS data from `storage` and writes its database and encryption key to `connections`. Preserve both volumes on upgrades. See [deployment and recovery](maintenance.md#deployment) for migration and backup instructions. The local test inbox is exclusive to the Bun demo. Use `bun run check:connections` for offline delivery and lifecycle checks.
