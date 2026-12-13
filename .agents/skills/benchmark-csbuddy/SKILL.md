---
name: benchmark-csbuddy
description: Benchmark CSBuddy end to end on an isolated local production build, detect edge cases and performance regressions, and deliver a dark HTML report with evidence and prioritized improvements. Use for full-system benchmarks, bottleneck analysis, load tests, performans analizi, sınır durumları and iyileştirme raporu.
---

# Benchmark CSBuddy

Work from the repository root. Read [the measurement guide](../../../docs/performance.md) and inspect the current scripts and [service boundaries](../../../docs/architecture.md) for new or changed workloads. Keep this a measurement and recommendation task unless the user also requests fixes.

## Collect evidence

- Use the pinned Bun, installed dependencies and Playwright Chromium. If missing, run `bun install --frozen-lockfile` and `bun --bun x playwright install chromium` as needed. Avoid other CPU-heavy work during measurement.
- Run `bun run benchmark:system` for a system review. Use `--smoke` only for validation or an explicitly quick review. Use the directory printed by this run as `$OUT`. For an existing run supplied by the user, inspect that directory directly. If restricted to existing evidence, skip new measurements and probes, mark unconfirmed observations and propose follow-up tests.
- The runner builds a disposable copy, runs checks and measurements sequentially, and removes the working copy. Keep all extra probes local with synthetic data. Do not start live workers, call delivery providers, use credentials or direct load at an external deployment.
- Read `run.json`, the relevant logs, raw JSON and screenshots even on nonzero exit. Recover setup issues and retry affected measurements when possible. Mark failed, skipped, unsupported and zero-sample cases. A stopped fixture worker can return 503. Expected error responses are controls. Record build and contract checks separately from latency and throughput.

## Identify edge cases

Inspect `edges.json` for status mismatches, cursor gaps, duplicate or reordered rows, and disagreement under concurrency. Check `screens.log` for overflow. Examine browser errors and large differences between mobile and desktop, cache states, or sequential and parallel calls. Check the RSS, Connections and publisher tests for retention, retries, batch splitting and duplicate delivery protections.

Go beyond the fixed probes. Derive relevant boundaries from the current schemas, changed code and observed outliers. Exercise nearby valid and invalid inputs with a control. Consider empty data, ties, Unicode, exact batch limits, stale versions, delayed responses and repeated UI actions. Keep additional temporary probes in the ignored run directory. Reproduce a suspected problem independently and minimize the input. For each confirmed issue include the command or steps, input, expected contract and source, actual result, frequency, user impact and a regression check. Distinguish harness failures, untested risks and confirmed application defects.

## Interpret and deliver

- Inspect p50, p95, sample counts, individual outliers, bytes, long tasks and request counts. Check mixed errors and publication identity, and use server samples only inside the load interval. Treat simulated payloads and ranking alternatives as experiments. Compare equivalent outputs and account for gzip, setup cost and memory. Do not project local timings onto production.
- For a supplied baseline, verify machine, toolchain, build settings, workload, dataset, ranking, concurrency, browser and emulation. Use `bun run benchmark:report "$OUT/services.json" --baseline "$BEFORE/services.json"` for compatible services, journeys, agents or native files. Check matching inputs for other suites separately. Show both values and signed changes. Repeat suspicious differences. Avoid regression claims from one run, a changed scenario or a smoke test.
- Trace the highest-impact findings to current source paths. Prioritize reproducible correctness or availability problems (P1), measured user-facing costs (P2), then lower-impact experiments (P3). Separate observations from hypotheses. Explain tradeoffs, effort and a measurable retest for each recommendation. Do not invent a bottleneck or promised gain.
- Write `$OUT/review.json` with a plain-text `summary` and a `findings` array ordered by priority. Each entry needs string fields `priority` (P1, P2 or P3), `title`, `evidence`, `action` and `verify`. Include edge-case reproductions in evidence. Include coverage gaps and baseline limitations in the summary. Use the user's language for the analysis.
- Run `bun run benchmark:system:report "$OUT"` to merge that analysis into the standalone dark `report.html`. Check the rendered report and reconcile counts with the raw files. Link the HTML and run directory, summarize the highest priorities and state limitations. Keep artifacts out of Git.
