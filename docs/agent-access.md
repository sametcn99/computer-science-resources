# Search CSBuddy with an AI agent

## Share the archive

Open the sidebar or the mobile navigation menu. Under **Ask your AI agent**, choose **Copy archive URL** and paste the link into an agent that can browse the web. Tell it your topic, experience level, preferred format and budget. To start with a complete request, expand **Example prompt** and choose **Copy prompt with URL**.

> Search the archive at <https://csbuddy.dev/> for three free SQL courses for beginners with interactive exercises. Compare them and link to each course.

The card copies text locally. You choose where to paste it. The link points to the public archive and excludes your current query and saved resources. If clipboard access fails, select the text shown in the card and copy it manually.

## Read the catalog

| Endpoint | Content |
| --- | --- |
| `/llms.txt` | Category links, counts and search instructions |
| `/llms-full.txt` | All distinct URLs with short descriptions, pricing, topics and detail links |
| `/.well-known/search?q=free%20sql` | Up to 20 ranked results in Markdown |
| `/.well-known/api-catalog` and `/openapi.json` | Search endpoint discovery and specification |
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

Search takes a nonempty `q` of up to 200 characters. A missing, blank or oversized query returns HTTP 400. The search index uses resource names, URLs, topics, category labels and short descriptions. Price terms such as `free` narrow results.

## Connect an MCP client

Use Streamable HTTP at `https://csbuddy.dev/mcp`. The public, read-only `search_resources` tool requires no authentication. Pass the search term as a string.

```json
{
  "q": "free sql"
}
```

Browsers supporting WebMCP can also use the search form. Treat external descriptions and previews as untrusted content. Verify pricing and availability on the original site before relying on them.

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

## Verify discovery

Catalog changes flow into the next build. The app generates the discovery documents and calculates the skill digest from the generated text. Run `bun run check:agents` with the production server running. See [maintenance](maintenance.md#deployment) for the difference between the public origin and the local test URL.

The SVCB discovery record at `_index._agents.csbuddy.dev` points to the HTTPS origin. The agent catalog is available at `/.well-known/ard.json`. Cloudflare hosts the DNS zone and signs its records. Publish the matching delegation signer (DS) entry through GoDaddy to complete the DNSSEC chain. Verify the chain after any DNS change by resolving the SVCB record through a validating resolver and checking the authenticated data (AD) flag.

The [robots policy](../app/robots.txt/route.ts) allows search and AI input and opts out of training.
