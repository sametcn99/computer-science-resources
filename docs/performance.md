# Reproduce CSBuddy performance measurements

Run from the repository root with Bun, Playwright Chromium and a production build. Use a stationary SQLite publication. Keep the worker stopped for a fixed dataset, or use a snapshot. The new HTTP suites target loopback only. Use the same Bun and browser versions, machine, data, ranking, throttling and build settings for comparisons.

## Run the system benchmark

Use the repository skill `$benchmark-csbuddy` to investigate bottlenecks, reproduce edge cases and add prioritized improvements to the HTML report. To collect measurements directly, install the dependencies and Chromium once, then choose a run mode.

```sh
bun install --frozen-lockfile
bun --bun x playwright install chromium
bun run benchmark:system --smoke
```

Omit `--smoke` for the full run. The [runner](../scripts/performance/system/run.ts) makes a disposable copy of the working files listed by Git, including non-ignored new files, and installed dependencies. It excludes environment files, uses a fresh fixture and builds with four workers. It starts its own loopback server and removes the copy when finished. Allow space for the dependencies and build. No live worker, publisher, bot or delivery credentials are needed.

- The offline checks cover RSS, Connections, Telegram and Discord. Measurements include catalog import, ranking, SQLite routes, feed parsing and publication, Telegram batch planning, Discord rendering, in-memory vault challenges, Private client snapshot round trips through a local relay and Connections matching up to 10,000 subscriptions. They exclude provider delivery, Private client startup, multi-device synchronization and production infrastructure.
- The server checks cover API contracts, agents, pagination, limits, missing results, stale publications, cursor traversal against export order and concurrent reads. The suite measures HTTP services, browser tools, both browser profiles, agent workflows and payloads. It captures screenshots and measures mixed traffic with server CPU, memory and timer drift.
- Full mode runs 10 loads and 20 journeys per profile, 60 service samples, 40 agent workflows per case, 30 native tool samples and 300 seconds of mixed traffic. After that load, the runner starts nine new servers for the [detail page test](../scripts/performance/system/details.ts). Smoke mode starts one. Smoke mode keeps the build and offline checks, uses one load and journey per profile and shortens mixed traffic to six seconds. Use it to verify execution. Avoid timing comparisons with a full run.

Open `report.html` in the printed `.performance/system-*` directory. Review `run.json` for commands and status, `edges.json` for expected and observed results, and the individual logs, JSON files and screenshots for evidence. A failed step produces a nonzero exit and a partial report. An expected error response can pass a boundary check. The report distinguishes skipped scenarios from measured ones.

To regenerate the Turkish HTML report without rerunning measurements, set `OUT` to that directory and run `bun run benchmark:system:report "$OUT"`. The skill adds its analysis through an optional `review.json` in that directory. Keep comparisons within matching datasets and workloads. Fixture article dates are relative to the UTC day, so the RSS version can change between days.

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
| `journeys` | One new context per run, then the same tab for category, topic, paging, jump, detail, back, bookmarks, RSS, search and pricing. Crossing into or out of RSS loads a new document in the same tab. The benchmark carries the click timestamp across that boundary using the two performance time origins. Times start at the captured input event, before history navigation or at navigation start for the initial page. Mobile menu opening and pointer positioning precede the click. The bookmark.saved step now toggles the Saved filter in All resources. Older runs measured a page navigation and should be kept separate. Target URL, rendered controls, relevant fetches and two consecutive readiness checks separated by an animation frame gate the result. |
| `services` | Complete HTTP bodies and response header times, error controls, eight WebMCP POSTs, the batch endpoint, A2A and SDK connect, list and search. Standard cases retain the first request separately and warm up once more. Detail probes sample up to `--runs` distinct sitemap URLs, request each twice and group full-body times by visit and actual `x-nextjs-cache` value. The system runner also writes `details.json`. Each new process receives the same metadata and catalog requests, then visits three sitemap details twice each, rotating the starting URL. Compare the first detail in a process, later distinct details and immediate repeats separately by actual cache header. This excludes process launch time. Conditional RSS, preview and fallback SVG probes check HTTP 304 when an ETag is available. Four parallel cases share the requested total sample count across 1–16 callers. Concurrency 1 skips the parallel phase. Worker health 503 is recorded explicitly on stopped fixtures. |
| `agents` | Checks result order across Markdown and REST, runs SQL, Docker and RSS examples via WebMCP HTTP with JSON parsing. The first workflow run is excluded. By default, a missing The New Stack yields a skipped scenario with zero samples. The system runner uses `--publisher first` to select the first fixture post’s publisher before timing. No model or publisher calls. |
| `native` | Invokes the eight registered tools and the two forms of search through Chromium's WebMCP API. Timings exclude discovery and the first invocation. The runner supports document.modelContext and ToolSource. It logs discovery separately from execution. The form probes require declarative WebMCP support. |
| `payloads` | Compares JSON and gzip sizes of public identities and simulated digest and window formats. No timed loop. |
| `screens` | Captures nine interface states, including the open backup dialog, at each viewport under `.performance/screens/`. Prints document overflow and available browser tools. |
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

## Measure Start

Build both revisions with the same browser, environment, worker count and [fixed RSS publication](../worker/tests/README.md#start-an-offline-reader-fixture). At widths of 360, 768 and 1440 pixels, collect five fresh contexts and one warm reload in each. Capture request counts, same-origin script bytes compressed with gzip, layout shifts without recent input and time from navigation until the finder can accept its keyboard shortcut. Open the dialog after each measurement and verify focus. Keep the raw observations alongside the commit and screenshots. Repeat with an existing library, hidden items and unavailable RSS.

Target median search readiness within 10% of the previous build, layout shift at most 0.10 and at most 30 KiB additional compressed initial JavaScript. Record the measurement window and variation. Check for any utility worker or per-card network request before activation. Exercise slow connections separately. Use `START_SHOTS=/path/to/existing/directory bun run check:start-ui` for local fixture screenshots.
