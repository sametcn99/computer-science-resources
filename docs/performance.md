# Reproduce CSBuddy performance measurements

Run from the repository root with Bun, Playwright Chromium and a production build. Use a stationary SQLite publication. Keep the worker stopped for a fixed dataset, or use a snapshot. The new HTTP suites target loopback only. Use the same Bun and browser versions, machine, data, ranking, throttling and build settings for comparisons.

## Prepare a local server

The offline fixture has 100 articles, a sample SQLBolt preview and a duplicate LeetCode title. Use this fixture for `bun run check:preview-ui`. A populated local worker store exercises larger publications and the publisher example. Use at least 48 consecutive source groups across the feed for the two-page UI tests.

```sh
bun install --frozen-lockfile
bun --bun x playwright install chromium
export CSBUDDY_STORAGE="$(mktemp -d)"
bun worker/tests/rss-fixture.ts
UMAMI_SCRIPT_URL='' CSBUDDY_BUILD_WORKERS=4 bun run build
copy=$(bun run benchmark:ranked-copy)
echo "$copy"
CSBUDDY_STORAGE="$copy" UMAMI_SCRIPT_URL='' bun run start -H 127.0.0.1 -p 3388
```

To use an existing worker publication, skip the temporary directory and fixture commands and set `CSBUDDY_STORAGE` to its directory (default `.storage`). The copy command uses SQLite VACUUM INTO, migrates only the new copy and publishes ranking from local inputs. Add `--retain-recent` to reconcile the copied feeds at the original publication timestamp with the current worker's retention rules. This may change the publication and available publishers. Each copy has its own directory under `.performance/`. Remove stale copies after stopping the server. For an editorial-order comparison, use the original unranked fixture on a separate port.

## Collect measurements

In another terminal, set the same server address. The older [initial loading benchmark](maintenance.md#performance-benchmarks) also accepts a baseline. Avoid running suites concurrently.

```sh
export SITE_URL=http://127.0.0.1:3388
mkdir -p .performance
bun run check:api
bun run check:agents --browser
bun run benchmark --runs 10 --output .performance/load.json
bun run benchmark:journeys --runs 20 --output .performance/desktop.json
bun run benchmark:journeys --profile mobile --latency 80 --runs 12 --output .performance/mobile.json
bun run benchmark:services --runs 60 --concurrency 6
bun run benchmark:agents --runs 40
bun run benchmark:native --runs 30
bun run benchmark:payloads
bun run benchmark:screens
```

| Command suffix | What it measures |
| --- | --- |
| `journeys` | One new context per run, then the same tab for category, topic, paging, jump, detail, back, bookmarks, RSS, search and pricing. Times start at the captured input event, before history navigation or at navigation start for the initial page. Mobile menu opening and pointer positioning precede the click. The bookmark.saved step now toggles the Saved filter in All resources. Older runs measured a page navigation and should be kept separate. Target URL, rendered controls, relevant fetches and two consecutive readiness checks separated by an animation frame gate the result. |
| `services` | Complete HTTP bodies and response header times, error controls, eight WebMCP POSTs, the batch endpoint, A2A and SDK connect, list and search. Standard cases retain the first request separately and warm up once more. Detail probes sample up to `--runs` distinct sitemap URLs, request each twice and group full-body times by visit and actual `x-nextjs-cache` value. Use a fresh server for cold measurements. Conditional RSS, preview and fallback SVG probes check HTTP 304 when an ETag is available. Four parallel cases share the requested total sample count across 1–16 callers. Concurrency 1 skips the parallel phase. Worker health 503 is recorded explicitly on stopped fixtures. |
| `agents` | Checks result order across Markdown and REST, runs SQL, Docker and RSS examples via WebMCP HTTP with JSON parsing. The first workflow run is excluded. Missing The New Stack yields a skipped scenario with zero samples. No model or publisher calls. |
| `native` | Invokes the eight registered tools and the two forms of search through Chromium's WebMCP API. Timings exclude discovery and the first invocation. Requires a browser exposing document.modelContext with WebMCP enabled. |
| `payloads` | Compares JSON and gzip sizes of public identities and simulated digest and window formats. No timed loop. |
| `screens` | Captures eight interface states, including the open backup dialog, at each viewport under `.performance/screens/`. Prints document overflow and available browser tools. |
| `ranking` | In-process comparison of the current ranked query with cached page boundaries and URL lookups. Verifies identical outputs for four unfiltered root pages. The production path uses integer IDs. Run `check:indexed-pages` for a full equivalence check. |

For the ranking experiment set `CSBUDDY_STORAGE` to the copy path printed in the first terminal. Run `bun run benchmark:ranking > .performance/ranking.json` from the repository root with the same catalog build. Add `--planner-join` to let SQLite choose the join order instead of driving lookups from the page slice.

Desktop uses 1440 × 900. Mobile uses 390 × 844 and 4× CPU slowdown for journeys. Latency is an optional Chromium network emulation parameter in milliseconds, without bandwidth throttling. Browser timing runs use reduced motion. Resource Timing counts fetch entries available when the view becomes ready, including cached or interrupted requests. Transfer includes response overhead where Chromium reports it. Body size is decoded. Long task totals are a diagnostic sample from the observer. These laboratory metrics do not measure field interaction latency.

## Compare runs

Use distinct output paths with `--output`. The report command prints a Markdown table for journeys, services, native or agents JSON. Baseline comparisons require all previous cases and allow added probes with no delta. They check the browser, profile and dataset identifiers. Positive time changes mean slower results. Verify machine and build settings separately.

```sh
bun run benchmark:report .performance/services.json > .performance/services.md
bun run benchmark:services --runs 60 --concurrency 6 --output .performance/after.json
bun run benchmark:report .performance/after.json --baseline .performance/services.json
```

The median averages the center pair for even counts. The p95 uses nearest rank, so it equals the maximum below 20 samples. Inspect raw samples and repeat suspicious tails. Request or tool failures stop the timed suite. Run the contract checks separately. Local reports, screenshots and SQLite copies are excluded from Git and the Docker build context.

## Sustained traffic

Run `bun run benchmark:mixed --runs 300 --concurrency 4 --pause 150` with the same loopback SITE_URL. Here runs means seconds, and pause is the think time in milliseconds per client. Ten rotating requests cover ranked windows, search, structured tools, RSS, details and facets. The report retains before and after publications, samples, order hit counts and errors. Any HTTP or JSON failure makes the command exit unsuccessfully.

For optional server metrics, start this instrumented server from the root after building. Use an absolute path to the selected storage directory. The preload samples the local server process once a second. Its 50 ms timer drift is a proxy for scheduling delays. CPU is measured in core equivalents. Memory is in bytes. Filter the JSON lines by the mixed run's started and finished timestamps.

```sh
mkdir -p .performance
export CSBUDDY_RESOURCE_ROOT="$PWD/data/resources"
export CSBUDDY_METRICS="$PWD/.performance/server.jsonl"
export CSBUDDY_STORAGE="$PWD/.storage"
cd web
bun --bun --preload ../scripts/performance/server-metrics.ts ../node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3388
```

Use `bun scripts/performance/mixed-report.ts .performance/mixed.json .performance/server.jsonl` for Markdown tables of route latencies, publication changes, errors, CPU, memory and timer drift. Omit the JSONL argument for client measurements only.
