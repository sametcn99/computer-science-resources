---
name: fix-accessibility
description: Research, reproduce, fix and retest accessibility issues in CSBuddy. Use for WCAG 2.2 AA audits, accessibility or a11y improvements, Turkish erişilebilirlik incelemesi, keyboard navigation, screen reader semantics, contrast, zoom, reflow, focus and reduced motion problems.
---

# Research and fix CSBuddy accessibility

Work from the repository root. Default to implementing verified fixes and regression tests. Respect requests for research or reporting only. Read AGENTS.md, [ACCESSIBILITY.md](../../../ACCESSIBILITY.md), the relevant implementation and tests. Inspect git status and diffs first. Preserve concurrent work. Keep production exploration read-only and make changes locally.

## Research the barrier

- Reproduce the affected user journey. For a general review inventory shared layout, Home, navigation, resource search and details, RSS, docs, forms, error states and mobile dialogs. Prioritize blocked tasks and shared components. For a focused request stay within that feature and its dependencies.
- Look up applicable A and AA success criteria in [WCAG 2.2](https://www.w3.org/TR/WCAG22/), follow the Understanding links for exceptions and examples, and use [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/) for interaction patterns. Check native HTML behavior before adding ARIA. Link specific evidence in the report. Distinguish normative requirements, advisory patterns, axe best practices and CSBuddy usability promises.
- Record URL, viewport, state, input steps, expected and observed behavior, affected users and component. Group recurring findings by root cause. Confirm incomplete checks and automated flags manually before editing.

## Establish a local baseline

Use an existing local CSBuddy server when it reflects this checkout. Otherwise run `bun run build:catalog` if needed and `bun run dev`. Verify CSS, data, hydration and the intended UI loaded. A stale build, empty RSS store or development overlay can mislead. Stop only servers you started.

Install missing browser and scanner dependencies once. Keep the scanner isolated from project manifests.

```sh
bun --bun x playwright install chromium
npm install --prefix .cache/a11y --ignore-scripts --no-audit --no-fund axe-core@4.14.1
SITE_URL=http://localhost:3000 bun .agents/skills/fix-accessibility/scripts/scan.ts
```

Append paths such as `/resources /rss` to narrow the scan. Defaults cover Home, Resources, RSS, Docs and About. Add representative detail routes discovered through the UI. The helper uses fresh Chromium contexts at 1280 and 320 CSS pixels, with touch and reduced motion on the narrow pass. Save the printed run directory. Inspect each JSON file for selectors, rule tags, failure summaries, incomplete checks, overflow and errors. Exit success indicates scan completion only. Review dynamic states separately.

## Exercise actual interactions

- Use Playwright keyboard input, role locators and accessibility snapshots. Verify visible, unobscured focus and logical Tab and Shift+Tab order, skip links, Ctrl/⌘+K, search arrows and Enter, result restoration, bookmarks, pagination and virtualized scrolling. Inspect heading order, landmarks, visible labels within accessible names, icon controls and meaningful alternatives.
- Open the mobile drawer, RSS filters, saved views and backup dialogs. Test Escape, focus containment for modals, background isolation, return focus, internal scrolling and reaching the last action. Exercise validation errors, loading, no matches, live result counts and Undo. Use synthetic local data for private flows.
- Inspect text and control contrast in normal, hover, focus and selected states. Check target spacing and exceptions, 200% text resizing, narrow reflow, forced colors, pause controls and reduced motion. Test desktop reduced motion separately. Inspect clipping inside components even when document overflow is zero.
- Use a real screen reader when available for reading order and announcements. Report the exact browser and assistive technology used. Accessibility snapshots alone cannot verify spoken output.

## Fix and verify

1. Add or extend a behavioral regression check that fails on the original barrier when feasible. Prefer the closest existing Playwright script under `scripts/`. Test the user outcome using accessible names, state, focus, keyboard actions or geometry.
2. Fix the owning component with native controls, visible labels and semantic structure. Use static Tailwind utilities per AGENTS.md. Preserve working keyboard, pointer and touch behavior. Avoid hiding interactive content from assistive technology, suppressing rules or removing focus outlines to pass a scan.
3. Repeat the exact navigation and scan against the updated checkout. Compare by route, state, width, rule and target. Check shared consumers, regressions and incomplete results. Run relevant Bun checks such as `check:experience`, `check:pagination`, `check:scrolling` or `check:rss-ui` after inspecting their fixture requirements. Run lint and type checks. Update user-facing instructions when behavior changes.
4. Report in the user's language. Summarize impact, linked criteria, reproduction, files changed, before/after evidence and tests. Separate fixed, unresolved, unverified and advisory items. Disclose missing fixtures, browser coverage and baseline failures. Avoid claiming full WCAG conformance from automated results. Do not publish changes unless requested.
