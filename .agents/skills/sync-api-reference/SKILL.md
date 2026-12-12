---
name: sync-api-reference
description: Audit and synchronize CSBuddy HTTP routes, OpenAPI 3.1 schemas, Scalar API Reference, and API contract tests. Use when endpoints are added, removed or changed, when a documented request fails, or when checking whether the public reference covers the implementation.
---

# Sync CSBuddy API Reference

Work from the repository root. Preserve the user's scope. For a review, report discrepancies with file and handler evidence. For a synchronization request, correct the contract, examples, affected guides and regression checks. Avoid changing runtime behavior just to make an example pass.

## Establish the surface

1. Inspect `git status --short`, repository instructions, package scripts and the selected server origin. Keep unrelated edits intact. Distinguish a local working tree from an older build or a deployed instance.
2. Inventory operations independently of the published specification. Use the [route and contract guide](references/contracts.md) for catch-all expansion, service boundaries and schema ownership.
3. Compare sets of **HTTP method plus normalized path** in both directions. Track missing operations, stale entries, mismatched parameters, auth requirements, media types, status codes and examples separately. A single route can implement multiple operations. Matching totals can conceal substitutions.
4. Fetch the actual local `/openapi.json` and open `/api-reference`. Scalar reads that document. If the operation exists only in the document, inspect the renderer, navigation, asset loading and browser errors before touching the route.

## Maintain the contract

- Trace each changed operation from its public handler through parsing, validation, authorization, response serialization and proxy behavior. Account for disabled-service branches and conditional responses.
- Edit the generators under `web/app/openapi.json/`. Keep stable operation IDs, accurate tags and a single definition for each object key. Spreading two path objects with the same path can discard a method silently.
- Reuse runtime definitions and shared validation schemas where possible. Keep server storage, worker startup and outbound network modules out of the static OpenAPI build. Match the Docker build context.
- Use realistic, disposable examples. Verify required fields, defaults, array encoding, enum values, limits, nullable values, omitted fields and content types against the actual handler. Include alternate success bodies and actionable errors.
- Keep private read URLs, recipient tokens, management keys and destination credentials distinct. Never use saved user credentials for verification. Use local fixtures for writes and deliveries. Do not send real provider messages as part of a documentation check.
- Update the affected sections of `docs/agent-access.md`, `docs/architecture.md`, `docs/rss-connections.md`, `docs/maintenance.md` and README when their claims change. Check the API index and discovery links for renamed entry points.
- Add a contract assertion for each new behavior. Extend route expansion for new routing conventions. Derive expected routes from implementation evidence, independently of the generated paths.

## Verify

Use an existing local instance when it matches the working tree. See [local verification and failure diagnosis](references/contracts.md#local-verification) for setup and isolated tests.

```sh
export SITE_URL=http://127.0.0.1:3010
bun run check:api
bun run check:connections
bun run lint
bun run format:check
git diff --check
```

The API suite includes the source inventory and Scalar browser check. Run the Connections suite for changes to its schema, management operations or feed formats. Use the focused browser check during iteration. Validate the generated document with an OpenAPI 3.1 validator when changing schema composition or security definitions. For routing changes, demonstrate that a missing method fails the inventory check using a temporary copy of the specification.

Report the instance, counts of paths and operations, concrete discrepancies fixed or still open, and checks actually performed. Separate browser navigation coverage from live execution of requests. Identify any unverified provider, deployment or service state. Keep sensitive request bodies, URLs and credentials out of reports.
