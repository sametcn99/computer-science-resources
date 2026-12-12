---
name: sync-codebase-docs
description: Analyze the current CSBuddy codebase to create missing documentation, expand incomplete guides and correct outdated details in docs, README and contributor guides. Use for repository-wide documentation reviews, feature walkthroughs, architecture diagrams, API references and documentation updates after code changes.
---

# Sync CSBuddy documentation with the codebase

Use the repository’s current behavior as the basis for maintainable English documentation. Work from the repository root. Read AGENTS.md and [the repository guide](references/repository.md) before choosing the affected sources and checks.

## Choose scope and baseline

- For a repository-wide request, map the primary user journeys, public interfaces, worker jobs and operational procedures against the entire documentation inventory. Include capabilities with no existing guide.
- For a feature request, trace that feature and the documents that link to or depend on it. For a change-based request, inspect the requested diff, its callers, tests and affected contracts. Respect a specified branch, commit or release. Otherwise use the current checkout including uncommitted and untracked implementation files.
- For an audit only, return prioritized findings with evidence and proposed edits. For creation or synchronization, make the changes and verify them. Keep application changes outside documentation work unless requested. Flag discrepancies that require a product decision.
- Inspect the working tree before editing. Preserve existing edits and separate your changes from baseline issues. Never infer what is deployed from local source alone.

Useful starting commands include the following.

```sh
git status --short
git diff --stat
git diff --cached --stat
rg --files docs web/app web/pages worker shared webhooks scripts .github/workflows
rg -n '^#{1,3} ' README.md CONTRIBUTING.md ACCESSIBILITY.md SECURITY.md docs
```

## Build an evidence map

For each topic, identify who needs the documentation and what they should be able to accomplish. Start at a real entry point such as a visible button, HTTP route, package script, startup command or scheduled job. Follow it through configuration, validation, state transitions, persistence, output and error handling. Look for environment overrides, feature flags and differences between development, demo and production.

Keep a working table during substantial reviews. Use actual source paths and symbols or test names for evidence.

| Reader task or claim | Implementation and test evidence | Current guide or gap | Decision | Verification |
| --- | --- | --- | --- | --- |
| Example, recover a connection | Trace the drawer, recovery handler and token tests | Existing guide omits provider exceptions | Expand recovery steps and link from setup | Check eligible and excluded destinations |

- Classify claims as accurate, missing, incomplete, outdated, conflicting or unverified. Prioritize errors that can lose data, disclose secrets, break setup or give a false account of permissions.
- Compare defaults, accepted values, units, deadlines, limits, statuses and failure paths at the boundary that enforces them. Read both client and server. Confirm whether a setting is persisted, ignored, overridden or available only under a condition.
- Reproduce uncertain behavior with a small local fixture or focused test. When tests, source and UI disagree, describe the observed difference and identify the unresolved question. Distinguish runtime behavior from design proposals and historical measurements.
- For external product claims, check current authoritative sources and link the relevant page. Do not present a provider capability as implemented until the local path supports it. A docs-only task does not authorize changing provider integrations.

## Create, expand and reconcile

1. Pick one canonical location per subject. Extend an existing guide for related tasks. Create a focused Markdown guide under `docs/` when a new audience or workflow needs independent navigation. Link it from the closest existing guide and update the README guide index where useful.
2. Write the shortest working path first. State who can use the feature, prerequisites, the starting screen or command, the expected result and how to verify it. Use the exact visible control labels and command names. Add deeper sections for behavior, limits and exceptions.
3. Fill gaps using the relevant content checklist in the reference. Include a realistic successful example and meaningful failure or recovery cases. Use synthetic values and safe local endpoints. Explain destructive actions and what remains after them. Never expose real access keys, personal feeds, private URLs or environment contents.
4. Reconcile all mentions of changed defaults, names, routes and commands. Search prose, code fences, diagrams, captions, example output, quick starts and inbound fragment links. Preserve stable headings when practical. When moving content, update its callers and verify both repository and site navigation.
5. Label proposals explicitly when requested. Keep unimplemented controls out of usage instructions. Preserve useful rationale, troubleshooting and accessibility details. Remove duplication by linking to the canonical explanation. Maintain the existing document language and style unless the user specifies otherwise.

## Verify before handing off

Run these checks from the repository root for guide changes.

```sh
bun .agents/skills/sync-codebase-docs/scripts/check-guides.ts
bun run lint:code
bun run format:check
git diff --check
```

The helper uses the site's catalog and renderer in a local process. It checks guide H1 counts, duplicate IDs, Mermaid rendering and local guide links. It does not prove factual accuracy or validate external links, repository file targets, application routes or all browser interactions. Check those separately when relevant. Include new untracked files in your review.

- Verify documented commands, sample payloads and permissions against the owning source and focused tests. Use disposable data for examples with side effects. Avoid live webhooks, publication, production data and irreversible operations.
- For new pages, renamed headings, navigation or diagrams, inspect the rendered result on a local site. Check discovery from `/docs`, direct loads, section links, mobile tables, code overflow and diagram controls. Use the build and site checks described in the reference when publication behavior is affected.
- If a check fails, isolate the cause, fix introduced problems and rerun. Report pre-existing failures or inaccessible dependencies with the remaining uncertainty. Never claim an example ran or a deployment succeeded without evidence.

Summarize created and updated documents with direct links, material corrections, the evidence used, verification results and any remaining gaps. For a broad review, include uncovered or intentionally deferred topics. Avoid committing, pushing or deploying unless requested.
