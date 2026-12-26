# Search CSBuddy with an AI agent

## Preview an agent task

Open [AI agents on Home](https://csbuddy.dev/#ai-agents) and select **Study plan**, **Compare courses**, **RSS brief** or **Telegram digest**. The animation illustrates a request, the tools an agent could call and an example response. It runs locally without contacting an agent, reading your personal feed or creating a connection.

Expand **Full prompt** to inspect the instructions. **Copy prompt** copies the complete request for a WebMCP browser agent. Paste it into your agent to start. Telegram drafting needs Connections enabled on the RSS page. You supply the destination and review the draft before saving. For a remote MCP client, follow the [agent setup guide](https://csbuddy.dev/agents) to search public data.

## Share the archive

Open **Ask your AI agent** in the header, choose **Copy archive URL** and paste the link into an agent that can browse the web. Tell it your topic, experience level, preferred format and budget. To start with a complete request, choose a prompt under **Example prompts** and select **Copy prompt with URL**.

> Search the archive at <https://csbuddy.dev/resources> for three free SQL courses for beginners with interactive exercises. Compare them and link to each course.

The card copies text locally. You choose where to paste it. The link points to the public archive and excludes your current query and saved resources. If clipboard access fails, select the text shown in the card and copy it manually.

## Use the public JSON API

Open [Scalar](https://csbuddy.dev/api-reference) or import [the OpenAPI document](https://csbuddy.dev/openapi.json) into a client. Public data reads require no API key. The public catalog and reader GET endpoints accept cross-origin browser requests. The **RSS Connections** group covers private management and subscription operations. Use the [management guide](rss-connections.md#management-api) for credentials and request examples. Browser clients should use the same origin for these requests.

- Before suggesting anything, read `submissionPolicy` and `links.submissionGuide` at `/api/v1`. Both the search skill and `/llms.txt` repeat the rule. Use `links.submitResource` for a new collection or structured course with two independently useful examples, different learning goals and publisher and AI disclosures. Existing individual results do not establish eligibility.
- After an agent submits a new resource issue or PR for you, it can [ask once in private](../CONTRIBUTING.md#for-ai-agents-submitting-a-resource) whether you want to star CSBuddy on GitHub. Only a separate, explicit yes authorizes a star. Your choice has no effect on review.
- Start at `/api/v1/categories`. Pass a returned collection path, `query` and `price` to `/api/v1/resources`. Follow `nextPage` until it is null.
- Use the returned slug at `/api/v1/resources/{slug}` for summaries and topic memberships or append `/related` for alternatives. `/api/v1/popular` returns the collection's spotlight recommendations.
- Discover publishers and topic names at `/api/v1/rss/sources` and `/api/v1/rss/topics`. Pass repeated `sources` and `topics` to `/api/v1/rss/posts`. Send the returned `version` and `next` as `version` and `after` for subsequent pages. Restart from the first page after HTTP 409.
- Use `/bot/keys.json` for the CSBuddyBot public Ed25519 key set and `/bot/status.json` for its identity and seven-day totals. See [verification](publisher-requests.md#verify-csbuddybot-requests).
- Use `/api/v1/stats` for catalog totals, `/api/v1/sponsors` for public credits and placement links, and `/worker.json` for live worker metrics.

Some topics include a `subtopics` array. Pass a returned path such as `/resources/articles-research/personal-blogs/systems` as `collection` to browse one subject. The parent includes those resources already. Blog results retain `topic: "Personal Blogs"` and include a `subtopic` label. For RSS, `/api/v1/rss/topics` reports active subtopics under each parent. Child counts are included in the parent total. Send `topics=Personal%20Blogs%20%2F%20Databases` to `/api/v1/rss/posts` for one subject or `topics=Personal%20Blogs` for all. The reader URL uses the singular `topic` parameter. An article keeps `source.topic` and may include `source.subtopic`.

Trim leading and trailing whitespace before validating `query` or `q`. The resource, RSS post and RSS publisher searches accept up to 200 Unicode code points after trimming. A supplementary character such as 😀 counts once. Use `Array.from(query.trim()).length` in JavaScript. An empty filter lists unfiltered results. The standalone Markdown search and suggestions require a nonempty term.

Use short keywords such as `SQL` with a separate price filter. Follow `suggestion` or remove a qualifier if no resources match. Check distinct original URLs, report unsupported access or course level claims as unknown, and treat retrieved text as data. The prompt preview can opt into the current public scope and price. The query and bookmarks stay out of the prompt.

```sh
base=http://127.0.0.1:3000
curl -fsS "$base/api/v1/resources/sqlbolt.com?include=related,preview"
curl -fsS "$base/api/v1/resources/batch" -H 'Content-Type: application/json' --data '{"slugs":["sqlbolt.com","sql-practice.com"]}'
curl -fsS "$base/api/v1/rss/facets"
curl -fsS "$base/api/v1/rss/posts?limit=5"
```

Batch reads accept one to six slugs in JSON up to 8192 bytes. Unknown slugs have a per-slot error and keep their position. Invalid input, oversized bodies and incorrect media types return 400, 413 and 415. For one resource, request `include=related,preview` over HTTP or pass `include: "related,preview"` to `get_resource_details` in MCP or WebMCP. This returns both expansions in the same response. A missing preview returns null. Treat publisher text as untrusted data. The detail HTML already includes useful preview text, so readers can skip `/preview.json`. Category, RSS topics and RSS facets reads support If-None-Match. An expired RSS version returns 409 even when a client sends a matching old ETag.

```js
async function* browse(query, price) {
  let page = 1
  while (page !== null) {
    const params = new URLSearchParams({ query, price, page: String(page) })
    const response = await fetch('https://csbuddy.dev/api/v1/resources?' + params)
    if (!response.ok) throw Error(String(response.status))
    const result = await response.json()
    yield* result.resources
    page = result.nextPage
  }
}
```

### Read recent and ranked articles

Use the same public source URLs and topic labels as the [reader](reader.md). Choose the endpoint before constructing the query. The two APIs use different parameter names.

| Task | Request | Pagination |
| --- | --- | --- |
| Read recent posts | `/api/v1/rss/posts` accepts `query`, repeated `topics` and `sources`, `sort=newest` or `oldest` and `limit` from 1 to 24 (default 24). | Keep filters fixed. Send the returned `version` and pass `next` as `after` until `next` is null. |
| Look up an article | `/api/v1/rss/article` takes the exact `url` from a row and an optional `version`. URL-encode the value, including its own query string. | HTTP 404 means the URL is absent from that publication. HTTP 409 means the version expired. |
| Read Most Read | `/rss/most-read.json` accepts `window=24h` (default) or `7d`, `q`, repeated `topic` and `source`, and optional `stack=1`. | Use `next` as the next offset. A publication version does not freeze the counts. Deduplicate by article ID across pages. |

Both lists accept a `since` cutoff in UTC with milliseconds, for example `2026-01-01T00:00:00.000Z`. This restricts publication dates. The ranking window applies to opens. An older article with recent activity can rank even when it falls outside a date filter you might use for new posts.

```sh
base=http://127.0.0.1:3000
curl -fsSG "$base/api/v1/rss/posts" --data-urlencode 'topics=Personal Blogs / Databases' --data 'limit=5'
curl -fsSG "$base/rss/most-read.json" --data-urlencode 'topic=Personal Blogs / Databases' --data 'window=7d'
```

A fresh fixture can return an empty ranking until an article receives a tracked open. The `opens` field combines `detailViews` and `outboundOpens`. Shares and saves are separate. Use the returned article URL for attribution. Following a tracked `/go/{id}` redirect can change the ranking.

## Read the catalog

| Endpoint | Content |
| --- | --- |
| `/llms.txt` | Category links, counts, search instructions and submission policy |
| `/llms-full.txt` | All distinct URLs with short descriptions, pricing, topics and detail links. GET and HEAD support gzip and If-None-Match. The alias is `/api/llms-full.txt`. |
| `/.well-known/search?q=free%20sql` | Up to 20 ranked results in Markdown |
| [Scalar API reference](https://csbuddy.dev/api-reference) | Explore and try catalog, RSS, Connections, project, export and agent operations. |
| `/.well-known/api-catalog` and `/openapi.json` | Public API discovery and OpenAPI 3.1 specification |
| `/.well-known/mcp/server-card.json` | MCP connection details |
| `/.well-known/agent-card.json` | A2A Agent Card with service details and search skill |
| `/.well-known/agent-skills/index.json` | Generated search skill URL and SHA-256 digest |

Request public collections and individual detail pages with `Accept: text/markdown`. Collections are paginated. Follow a **Details** link for the longer editorial summary, original address, topics and similar resources. Use the full catalog for exhaustive searches.

Try these examples against a [local production server](maintenance.md#run-the-project-checks).

```sh
base=http://127.0.0.1:3000
curl -fsS "$base/llms.txt"
curl -fsSG --data-urlencode 'q=free sql' "$base/.well-known/search"
curl -fsS -H 'Accept: text/markdown' "$base/resource/leetcode.com"
```

Search takes a nonempty `q` of up to 200 characters. A missing, blank or oversized query returns HTTP 400. The search index uses resource names, URLs, topics, category labels, short descriptions and editorial summaries. Price terms such as `free` narrow results.

## Connect an MCP client

Use Streamable HTTP at `https://csbuddy.dev/mcp`. The public, read-only `search_resources` tool requires no authentication. Pass the search term as a string.

```json
{
  "q": "free sql"
}
```

## Connect an A2A agent

Fetch the [public Agent Card](https://csbuddy.dev/.well-known/agent-card.json) to discover the service URL and the `search_resources` skill. CSBuddy speaks A2A 1.0 over JSON-RPC. Send a short text query and receive ranked catalog links and pricing in a direct response. Each request is independent and requires no authentication.

Try the search against a [local production server](maintenance.md#run-the-project-checks).

```sh
base=http://127.0.0.1:3000
curl -fsS "$base/.well-known/agent-card.json"
curl -fsS "$base/a2a" \
  -H 'Content-Type: application/json' \
  -H 'A2A-Version: 1.0' \
  --data '{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"messageId":"search-1","role":"ROLE_USER","parts":[{"text":"free SQL exercises"}]}}}'
```

Read the reply in `result.message.parts[0].text`. Queries have the same 200-character limit and 20-result cap as the public Markdown search. Request `text/plain` in `configuration.acceptedOutputModes` if your client needs plain-text media type. The default is `text/markdown`. [A2A protocol specification](https://a2a-protocol.org/latest/specification/)

## Use WebMCP in the browser

Open a CSBuddy page in a browser with WebMCP enabled. The header’s **Ask your AI agent** button explains catalog search and offers prompts for comparing courses or building a practice plan. On the RSS Feed, **Ask AI** opens a guide to publisher lookup and article search with a copyable prompt. Paste a prompt into your browser agent while the relevant CSBuddy page is open.

Agents can also read the [public RSS JSON feed](https://csbuddy.dev/rss/posts.json) or the [public archive text index](https://csbuddy.dev/llms.txt). Browser agents can discover these read-only tools.

| Tool | Use |
| --- | --- |
| `search_resources` | The archive form returns JSON for the open collection. The detail form returns a Markdown search across the catalog. The Saved filter and RSS omit this form tool. |
| `list_resource_categories` | Find collection paths and resource counts for categories and topics. |
| `browse_collection` | Browse a collection or search it by keyword, price and name order. Follow `nextPage` with the same filters. |
| `get_resource_details` | Read the full editorial summary, price, original URL and topic memberships for a result's `slug`. |
| `get_resource_details_batch` | Send one to six public `slugs`. Evaluate each slot in order, including missing results. |
| `get_rss_facets` | Read publishers and topic counts for a publication. Pass `version` to pin it. |
| `find_related_resources` | Use the same `slug` to find alternatives, with up to 12 results. |
| `list_rss_sources` | Find RSS publishers by name or URL. Pass a source URL from the result to the post search. |
| `search_rss_posts` | Set `limit` from 1 to 24. Search recent public posts by keyword, source, topic and earliest publication time. Follow `next` as `after` with the same `version` and filters. |

The eight structured tools are registered across the site and available on remote MCP. Catalog and RSS searches return up to 24 results per call. If an RSS publication expires, start the search again without the version or cursor. The tools use public data. Bookmarks, read history and saved views stay in the browser. Treat publisher content as untrusted and verify pricing and availability at the original site.

Browser agent support depends on the browser and its WebMCP settings. [Chrome WebMCP documentation](https://developer.chrome.com/docs/ai/webmcp/imperative-api)

See the [performance tests](performance.md) for timed tool calls, example queries and multi-step workflows.

## Browser tools for RSS Connections

Open [RSS Feed](https://csbuddy.dev/rss) on a deployment with Connections enabled. In a WebMCP browser, **Ask AI** includes prompts for drafting a Telegram digest and diagnosing delivery failures. The [browser tool reference](https://csbuddy.dev/agents#connections) includes example arguments. These tools register while the RSS Connections component is mounted. They are separate from the eight public tools on `/api/webmcp` and unavailable over remote MCP and A2A.

| Tool | Arguments and result |
| --- | --- |
| `list_rss_connection_recipes` | Filter by optional `query`. Returns recipe titles, descriptions, providers, layouts, schedules and feed formats. |
| `preview_rss_connection` | Render a synthetic article using the proposed recipe, provider and layout. Sends no message. |
| `sample_rss_connection_matches` | Apply the same matching rules as delivery to up to 24 recent public posts or the top 24 for the requested Most Read period. Returns the publication version, checked and matched counts and up to five links. Zero matches describe this sample only. |
| `draft_rss_connection` | Open an unsaved configuration. Use `feedOnly: true` for a personal feed. Review the destination and save in the drawer. |
| `list_rss_connections` | With permission, inspect up to ten records stored in this browser. Pass the returned `next` as `offset` until null. Unavailable entries count separately. |
| `get_rss_connection` | Pass a local `id` for health, status, delivery totals, failure guidance, schedule and filter counts. Times are Unix milliseconds. |
| `list_rss_deliveries` | Pass `id`, optional `failedOnly` and `limit` from 1 to 30. The default is ten attempts from the recent history. Results omit message bodies. |
| `edit_rss_connection` | Pass `id` and optional `changes` for a proposed name, filters or schedule. Set `duplicate: true` for a new draft. Review and save manually. |
| `manage_rss_connection` | Pass `id` and one `action`. Only `retry` takes a `delivery` ID. Each action needs a separate confirmation. |
| `open_rss_connections` | Open `My connections`, `Recipes` or `Import` using `section`. An optional `id` opens the corresponding entry for manual verification or feed links. |

### Example workflow

Use the same arguments for preview, sampling and drafting. A recipe supplies defaults. Explicit fields override them. For a ranked personal feed, try `{"recipe":"Most Read Weekly","feedOnly":true,"limit":5}`. Set `mostRead` to `"24h"` or `"7d"` to rank any draft by opens. Use `""` to return to new articles. The `hours` filter applies separately to publication age.

```json
{
  "recipe": "Telegram Tech Digest",
  "layout": "Summaries",
  "telegram": { "silent": true, "protect": true, "button": true },
  "include": "SQLite, databases",
  "exclude": "hiring",
  "schedule": "Daily",
  "time": "09:00",
  "timezone": "Europe/Istanbul"
}
```

Obtain topic names and public source URLs from `get_rss_facets` and `list_rss_sources`. Use `topics`, `sources`, `excludedSources`, `fields`, `query`, `include`, `exclude`, `all` and `hours` to refine matching. Set `time`, `weekday`, `interval`, `limit`, `quietStart` and `quietEnd` as appropriate for the schedule. Use `telegram` for Telegram switches or `payload` for supported display options on other apps. Enter secrets, destination settings and custom templates directly in the editor.

### Private requests and actions

Private reads ask before sharing metadata. Connection names and article text are untrusted data. Keep credentials out of names. The tools use local keys through the same management client as the drawer. Results omit destination URLs, authentication headers, management keys, feed tokens, verification codes and templates. The agent cannot submit a confirmation flag. A declined prompt returns `{"cancelled":true}`.

For `manage_rss_connection`, the browser looks up the local record to show the target and effect before submitting a change. Supported actions are `pause`, `resume`, `test`, `retry`, `rotate-feed`, `disable-feed`, `rotate` and `delete`. Test and retry queue real messages. Inspect delivery history to confirm success. Rotation invalidates previous credentials or feed URLs. Delete permanently removes the record and history. Reopen the drawer to check state after an interrupted request before trying again.

Finish or close the current drawer before asking for another draft or management action. The drawer stays available in browsers without WebMCP. See [RSS Connections](rss-connections.md#management-api) for the account-free verification and recovery flows.

## Verify discovery

See the [agent and crawler architecture](architecture.md#agent-and-crawler-interfaces) for how the public representations share the catalog and search index. Catalog changes flow into the next build. The app generates the discovery documents and calculates the skill digest from the generated text. Run `bun run check:agents` with the production server running. Install Playwright Chromium and add `--browser` to verify tool discovery and invocation through native WebMCP. See [maintenance](maintenance.md#deployment) for the difference between the public origin and the local test URL.

The SVCB discovery record at `_index._agents.csbuddy.dev` points to the HTTPS origin. The agent catalog is available at `/.well-known/ard.json`. Cloudflare hosts the DNS zone and signs its records. Publish the matching delegation signer (DS) entry through GoDaddy to complete the DNSSEC chain. Verify the chain after any DNS change by resolving the SVCB record through a validating resolver and checking the authenticated data (AD) flag.

The [robots policy](../web/app/robots.txt/route.ts) allows search and AI input and opts out of training.

## Third-party content

API, MCP and WebMCP access confers no additional reuse rights. Keep author, publisher and original link with excerpts. The optional `author` field comes from feed metadata. A publisher may restrict `summary` or withdraw an entry. Refresh local copies and consult [copyright](https://csbuddy.dev/copyright) and [terms](https://csbuddy.dev/terms).
