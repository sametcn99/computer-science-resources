# Performance measurements

Use [services.ts](services.ts) for HTTP endpoints, [journeys.ts](journeys.ts) for browser interactions and [agents.ts](agents.ts) for agent requests. [ranked-copy.ts](ranked-copy.ts) creates a separate ranked SQLite copy for comparisons.

## Measure local HTTP services

Prepare a production server using the [performance guide](../../docs/performance.md). With that server on port 3388, run from the repository root in another terminal.

```sh
export SITE_URL=http://127.0.0.1:3388
mkdir -p .performance
bun run benchmark:services --runs 60 --concurrency 6 --output .performance/services.json
bun run benchmark:report .performance/services.json > .performance/services.md
```

Keep the publication fixed and run one suite at a time. For a second run, choose a new output filename and pass the original JSON to [report.ts](report.ts) with `--baseline`. Keep the machine, build settings and concurrency consistent.
