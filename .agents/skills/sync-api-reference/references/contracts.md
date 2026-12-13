# Route and contract guide

## Independent inventory

Start with these searches. Include hidden directories because Next.js serves discovery documents from `.well-known`.

```sh
rg --files --hidden web/app web/pages | rg '/route\.ts$|/pages/api/|/sitemap\.'
rg -n 'rewrites|redirects|Access-Control' web/next.config.ts
rg -n 'method|action ===|id ===|pathname' webhooks/main.ts
```

| Implementation | What to compare |
| --- | --- |
| `web/app/**/route.ts` | Named method exports, including alias exports. Convert single dynamic segments such as `[slug]` to `{slug}`. |
| `web/pages/api/` and `web/next.config.ts` | Handler method checks, public rewrites and independently reachable aliases. The compressed RSS and catalog exports explicitly support GET and HEAD. Include both aliases and exclude the Scalar browser bundle. |
| `web/app/.well-known/[...document]/route.ts` | Expand `generateStaticParams()` and inspect media types. The separate search handler has query parameters. |
| `web/app/markdown/[[...path]]/route.ts` | Expand `shared/catalog.ts` and `shared/resources.ts`. Check root, resource detail, category, topic, price and numbered pages. Page one omits the page segment. |
| `web/app/api/v1/rss/connections/[[...path]]/route.ts` | Compare the proxy's allowed methods with the actual state and action branches in `webhooks/main.ts`. Inspect collection creation, recovery, item methods and each named action. |
| `web/app/feeds/[filename]/route.ts` | Match the extension pattern, content negotiation by filename, conditional headers and rate-limit responses in `webhooks/feeds.ts`. |
| Metadata and renderer | Include machine-readable exports such as the sitemap and specification. Exclude the Scalar HTML shell and its JavaScript asset from the API inventory. |

Keep automatic HEAD fallbacks, CORS preflights, page navigation, redirects and development handlers separate from explicit API operations. The internal webhook health check, metrics and demo inbox belong to their own service boundaries. An accidental exposure should be reported separately. Avoid publishing private service addresses as public servers.

## Schema ownership

- `web/app/openapi.json/route.ts` assembles tags, paths, schemas and operation-level security schemes. Check the static build and `web/app/api/v1/route.ts` discovery links.
- `operations.ts` maps shared tool definitions to REST reads and the batch POST. Compare `web/app/webmcp/schema.ts`, `web/app/api/v1/read-tool.ts` and the actual tool handlers. Validate repeated query keys, path-bound fields, batch order and limits. Conditional endpoints use `web/app/api/v1/conditional.ts`.
- `models.ts` contains common response structures. The object helper requires all properties by default. Pass an explicit required list for values omitted by JSON serialization. Check missing fields separately from explicit nulls.
- `feeds.ts` covers reader, archive and project data. Validate each query mode, cursor and publication version combination. Exercise expired versions and empty data. Check raw export headers and 304 responses independently of JSON bodies.
- `agents.ts` covers discovery, Markdown and agent protocols. Inspect Accept requirements, origin handling, RPC error envelopes and notifications. Preserve the Scalar request hook for MCP.
- `connections.ts` derives its base configuration from `shared/connection-schema.ts`. Zod defaults, refinements and pre-validation transformations require separate attention. Check the differences between create, full edits, draft tests, masked reads and key rotation. Provider-specific checks also live in `webhooks/config.ts` and shared payload helpers.

For management requests, verify the required X-CSBuddy header. Scope Bearer security to protected item operations. Recovery accepts the destination and an optional proof. Recipient unsubscribe uses a body token. A personal feed URL contains a read capability and accepts no management key. Avoid real secret examples, public validators that upload the document, or interactive tests against production.

## Local verification

Use the repository's pinned Bun dependencies and Playwright Chromium. The default test origin is port 3000. For the optional Connections demo, build the catalog and run `bun run dev:connections` on port 3010. For reproducible pagination use the temporary RSS fixture in `docs/performance.md`. Keep the fixture separate from existing storage. A changing publication can invalidate a version between two reads.

| Check | Evidence and limitations |
| --- | --- |
| `bun run check:api-reference` | Reconciles handler methods, catch-all paths, required path parameters, management auth, local references and Scalar navigation. Review custom dispatch logic when adding new catch-alls or changing action syntax. |
| `bun run check:api` | Runs the public response checks and then the reference check. Uses AJV for selected payloads, exercises errors, CORS, caching, Markdown and pagination. |
| `bun run check:connections` | Uses temporary storage and test destinations for private feed and delivery contracts. Check that new branches have representative responses. |
| `bun run check:agents` | Exercise this suite for agent protocol changes against the supported fixture. |

To validate a local snapshot when the validator is available, use a unique temporary path.

```sh
snapshot="$(mktemp -d)/openapi.json"
curl -fsS "$SITE_URL/openapi.json" -o "$snapshot"
uvx openapi-spec-validator "$snapshot"
```

To test the inventory guard, remove one operation from an in-memory copy, serve only that copy on an ephemeral loopback port and run the reference check against it. Confirm the error names the missing method and path before the browser phase. Stop the temporary server and run the unmodified suite again.

## Diagnose mismatches

- If the document is stale, compare the running process, build mode, site URL and static route output. Keep the published canonical server and Scalar's current-instance override intentional.
- If Scalar is empty, inspect the HTML, self-hosted bundle, CSP and specification responses. Expand collapsed groups before counting links. Decode fragment identifiers before comparing templated paths.
- If a request works in curl but fails in Scalar, inspect the actual origin, serialized parameters, body, content type and required headers. Avoid broadening CORS or weakening authentication to fix an example.
- If the schema validator passes but a client fails, replay a safe fixture and compare its actual serialized response with the operation's exact status and media schema. A structurally valid document alone cannot establish runtime parity.
