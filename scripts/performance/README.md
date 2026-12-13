# Performance measurements

Use [services.ts](services.ts) for HTTP endpoints, [journeys.ts](journeys.ts) for browser interactions and [agents.ts](agents.ts) for agent requests. [ranked-copy.ts](ranked-copy.ts) creates a separate ranked SQLite copy for comparisons.

## Measure the system

Run `bun run benchmark:system` for a fresh production build and a sequential local run. Add `--smoke` to verify the workflow with fewer samples. The [runner](system/run.ts) prepares the [offline workloads](system/local.ts), launches its own server and executes the [boundary checks](system/edges.ts). After mixed traffic, [details.ts](system/details.ts) measures the first detail request and subsequent requests across fresh processes in the disposable build. The [HTML renderer](system/report.ts) uses the saved results. See the [performance guide](../../docs/performance.md#run-the-system-benchmark) for coverage and limits.

## Measure local HTTP services

Prepare a production server using the [performance guide](../../docs/performance.md). With that server on port 3388, run from the repository root in another terminal.

```sh
export SITE_URL=http://127.0.0.1:3388
mkdir -p .performance
bun run benchmark:services --runs 60 --concurrency 6 --output .performance/services.json
bun run benchmark:report .performance/services.json > .performance/services.md
```

Keep the publication fixed and run one suite at a time. For a second run, choose a new output filename and pass the original JSON to [report.ts](report.ts) with `--baseline`. Keep the machine, build settings and concurrency consistent.
