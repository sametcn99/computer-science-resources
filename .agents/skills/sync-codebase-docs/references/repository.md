# CSBuddy documentation ownership and checks

Treat paths as starting points. Resolve moved files and verify commands in package.json and the current workflows.

## Find the source of a claim

| Topic | Start the investigation here | Canonical documentation |
| --- | --- | --- |
| Getting started, project layout, contributing | package.json, AGENTS.md, CI workflows, data/resources, scripts/validate.ts | README.md, CONTRIBUTING.md |
| Catalog compilation, search, ranking, pagination | web/scripts/build-catalog.ts, shared/, web/app/, scripts/check-search.ts and related checks | docs/architecture.md and docs/maintenance.md |
| RSS ingestion and reading | worker/rss/, shared/rss/, web/pages/api/rss/posts.ts, web/app/rss/, worker/tests/ | docs/architecture.md and docs/maintenance.md |
| Personal feeds and outgoing webhooks | web/app/rss/, shared/connections.ts, shared/payloads.ts, shared/telegram.ts, webhooks/ | docs/rss-connections.md |
| Public APIs and agent access | web/app/api/, web/app/api-reference/, web/app/agents/, web/app/a2a/, web/app/mcp/, scripts/check-agents.ts | docs/agent-access.md and the published API reference |
| Build, runtime storage and deployment | Dockerfile, Compose definitions, web/run-next.sh, worker entry points, .github/workflows/ | docs/maintenance.md and docs/architecture.md |
| Performance | benchmark commands, fixtures, result collection and measurement conditions | docs/performance.md |
| Accessibility and security | Actual UI focus behavior, request handlers, auth, storage and relevant checks | ACCESSIBILITY.md, SECURITY.md and linked feature guides |

Review generated content separately. For example, `scripts/catalog-analytics.ts` writes `docs/catalog-analytics.md` through `bun run report:catalog`. Inspect the workflow, inputs and any other outputs before regenerating. Avoid manual changes that the next run would erase. If changing the generator exceeds scope, explain the required change. Keep measured values tied to the data version and method that produced them.

## Decide which details matter

### User guides

Follow a fresh user's path and a returning user's path. Include prerequisites, controls, defaults, optional settings, confirmation, persistence, editing, revocation, cancellation and recovery where supported. State what runs in the browser and what continues on the server. Include a scenario table when behavior depends on device, state or provider. Verify unavailable actions against their actual rendering conditions.

### API and configuration references

Trace route registration, method checks, validation, processing and response serialization. Record path, authentication, required headers, field types, defaults, accepted ranges and units, optional and nullable values, status codes, pagination, idempotency and error cases where applicable. Use matching request and response examples. For environment variables, document the reading process, when the value is read, override order, fallback and the effect of omission. Use placeholders for secrets.

### Architecture and operations

Trace the direction of data movement, process boundaries, read and write ownership, queues, caches, timing, retry and retention rules. Include state transitions and recovery paths that change operator decisions. For runbooks, document the working directory, dependencies, input data, expected output, health checks, failure symptoms and safe recovery. Separate demo flags from production configuration. Verify backup and rollback instructions before recommending them.

### Worked example of correcting a claim

A statement that closing the browser stops webhook delivery requires checking the drawer, stored management keys and the dispatch worker. Trace the browser key lookup in `web/app/rss/connections.tsx`, access checks in `webhooks/main.ts` and dispatch in `webhooks/store.ts`. Check lifecycle tests in `webhooks/check.ts`. Explain browser access and server delivery separately. Verify exceptions such as paused or deleted connections. Link to the lifecycle table instead of copying deadlines across multiple pages.

## Publish through the existing docs renderer

- Inspect `web/app/docs/catalog.ts`. The catalog discovers Markdown recursively, reads the first H1 for the title and derives the URL from the relative path. For example, `docs/guides/topic.md` maps to `/docs/guides/topic`. Use stable lowercase file names with hyphens. A new guide normally needs no custom route.
- Inspect `web/app/docs/page.tsx`, `web/app/docs/[...slug]/page.tsx` and `web/app/sitemap.ts` when changing discovery. The catalog's summaries map controls curated descriptions and priority. Check the fallback before proposing a metadata change. Keep application edits within the requested scope.
- `web/app/docs/render.ts` uses Bun Markdown with generated heading IDs and disabled raw HTML. Use one H1, H2 for on-page navigation and H3 for subsections. Verify actual rendered IDs after changing punctuation or repeated headings.
- Use relative Markdown links for guides, such as `[Deployment](maintenance.md#deployment)` from another top-level guide. Use root-relative paths for app routes. The renderer can turn unresolved relative paths into repository links. Check each changed file target on disk, including links to root files from nested guides.
- Use fenced Mermaid only when a diagram clarifies a verified relationship or workflow. Check the diagram against the code, include a nearby text explanation and keep labels short. The renderer converts supported diagrams to SVG images. Inspect image loading and the zoom, pan and reset controls in `web/app/docs/diagram.tsx`. A successful Markdown lint alone cannot detect a broken diagram.

## Choose verification proportional to the claim

| Change | Additional verification |
| --- | --- |
| Catalog examples and resource rules | Inspect validation logic and run `bun run validate` |
| Webhook and recovery behavior | Run `bun run check:connections` with fixtures, then use the local demo for UI steps |
| RSS reading and storage | Inspect `bun run check:rss` and the relevant worker tests |
| Public APIs or agent guidance | Check prerequisites for `bun run check:api` and `bun run check:agents` |
| New routes, navigation or rendering | Build with `bun run build:site` and check the built pages and guide links |
| Deployment examples | Check Compose configuration and `bun run check:compose` without deploying |

Read the current [maintenance checks](../../../../docs/maintenance.md#run-the-project-checks) and [fixture instructions](../../../../docs/performance.md#prepare-a-local-server). Reuse a compatible local server for manual checks. Avoid competing builds in the same directory. Run `bun run check:site` against a prepared local production server using its actual SITE_URL. Confirm routes and fragments in the browser even if the crawler succeeds.
