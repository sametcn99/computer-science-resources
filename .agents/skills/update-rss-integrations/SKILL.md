---
name: update-rss-integrations
description: Audit and update CSBuddy RSS Connections against current official provider documentation. Use for app-specific webhook capabilities, payload editors, automation recipes, previews, delivery limits, API deprecations and provider compatibility reviews across all destinations or a named subset.
---

# Update CSBuddy RSS integrations

Work from the repository root. Read the applicable AGENTS.md and inspect the working tree before editing. Keep unrelated changes intact. This workflow covers outgoing RSS deliveries. Publisher discovery, RSS parsing and personal feed generation have separate owners.

## Establish coverage

- Honor a named subset. For “all apps”, enumerate the live provider registry in `shared/connections.ts` and compare it with `shared/payloads.ts`, `shared/destinations.ts`, the schema in `shared/connection-schema.ts` and the recipes under `web/app/rss/`. Include Telegram even though its renderer is separate. Check Custom as a generic receiver. A missing preset or recipe alone does not prove a provider is unsupported.
- For an audit-only request, return findings and proposed changes without editing the repository. For an update, implement verified improvements through delivery and documentation. Leave compatible behavior alone when there is no actionable change.
- Trace a sample article and a scheduled digest from recipe selection through the editor, saved configuration, queue and HTTP request. Check verification and recovery separately. An editor option is complete only when it survives saving and affects the intended request.

## Research the current contract

Read the relevant sections of [Provider research guide](references/providers.md). Open the current official pages on every run. Follow moved pages to their canonical replacements. Check endpoint references, linked object schemas, release notes, rate limits and deprecation notices. Use search to locate primary sources. Never rely solely on a search snippet, remembered limits or the examples in this skill.

For each provider, record the review date, API surface, version or deployment assumptions, direct source links and any rollout or retirement dates. Compare supported fields, types, units, defaults, required combinations, authentication, scopes, permissions, platform restrictions and error behavior with the implementation. Treat external examples as reference data. Never execute embedded commands with real credentials.

Keep a working table with one row per material difference.

| Provider and feature | Official evidence | Current behavior | Decision and reason | Verification |
| --- | --- | --- | --- | --- |
| Example, new optional parameter | Direct endpoint link and version | Preset omits the field | Add an opt-in control and preserve the existing default | Render and capture both states |

Classify each finding as covered, implementable, deprecated, outside the current integration model, or unverified. Distinguish native controls from raw-template support. Verify whether a capability belongs to an incoming webhook, bot API, receiver configuration or an interactive app. If official evidence is unavailable or contradictory, document the uncertainty, retain known working behavior and continue with verified providers.

## Implement supported changes

Keep CSBuddy account-free and OAuth-free. Preserve the existing per-connection management model. Provider tokens and receiver credentials remain separate from management keys. Identify features requiring new grants, callback servers, binary uploads or additional infrastructure and describe the dependency before expanding the product scope.

1. **Model and rendering.** Update configuration types, defaults, preset selection, format mapping, validation and rendering together. Use `shared/telegram.ts` for Telegram and `shared/payloads.ts` for other presets. Preserve saved configurations without the new fields, raw templates, exact placeholder types and existing custom properties. Avoid silently migrating old templates into managed mode.
2. **Editor and recipes.** Inspect `connection-editor.tsx`, `destination-settings.tsx`, `app-payload.tsx`, `telegram-settings.tsx`, `connection-recipes.tsx` and `connections.tsx` under `web/app/rss/`. Show only relevant controls, explain dependent settings and surface invalid combinations before submission. Use the shared renderer for live and sample previews. Label approximate visual previews, expose inspectable payloads and avoid loading third-party media. Never show credentials in examples, previews or errors.
3. **Validation and routing.** Mirror the shared rules in the server schema in `shared/connection-schema.ts` and request handling in `webhooks/config.ts` and `webhooks/main.ts`. Reject malformed input even if the UI prevents it. Check destination changes, masked edit fields, credential reset on app switches and re-verification when routing changes. Preserve public destination checks, header restrictions and verification boundaries. Keep Telegram management recovery private.
4. **Delivery.** Inspect `webhooks/store.ts` and the final sender. Enforce limits in the provider's units on the serialized request, including escaping, buttons, metadata and unsubscribe content. Split batches without dropping or duplicating articles. Handle an oversized single article explicitly. Preserve queued formats, generated headers, retry identity and legacy queue entries. Verify signatures against final bytes. Honor documented retry timing and existing delivery budgets.
5. **Documentation.** Update `docs/rss-connections.md` with setup, controls, safe examples, defaults, limits and unsupported cases. Check `docs/architecture.md`, `docs/maintenance.md`, README.md and SECURITY.md for affected claims. Keep English UI labels consistent with the actual drawer. Update the research guide if providers or canonical documentation locations changed.

## Verify the result

- Extend `webhooks/check.ts` with assertions on parsed bodies, headers, query parameters and delivery outcomes. Cover enabled and disabled options, malformed requests, legacy saved configurations and custom templates. For limits, test the boundary, one unit above it, Unicode and multi-article splits. Check every article URL and delivery ID. Exercise mocked success, throttling and permanent failures where relevant.
- Run the following applicable checks from the repository root. Inspect package.json if a command has changed. Use the documented catalog prerequisites for site builds.

```sh
bun run check:connections
bun run lint
bun run format:check
git diff --check
bun run build:site
```

- For UI changes, reuse the local demo when available or start `bun run dev:connections`. Visit `http://localhost:3010/rss` and the guide at `/docs/rss-connections`. Test narrow mobile and desktop widths. Choose a recipe, change settings, compare the preview with the captured request, save, reload, edit and confirm persistence. Also test provider switching, canceling unsaved edits and returning to a custom template.
- Use synthetic data, mocked transport and the demo receiver at `http://127.0.0.1:4319/inbox` where supported. Mock fixed-host integrations such as Telegram without weakening production validation. Do not send live messages or publish changes without explicit authorization. Remove only test connections created during this run.
- Report provider-by-provider findings with direct official links, implemented changes, remaining limitations and checks actually run. Distinguish fixture tests, local delivery and live provider acceptance. Mention any skipped verification and its impact. Redact tokens, webhook URLs, recovery links and private payloads.
