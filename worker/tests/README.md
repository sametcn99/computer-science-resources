# Worker regression checks and fixtures

Run from the repository root. The worker checks are standalone Bun scripts.

- `bun run check:rss` runs [signature verification and key persistence](check-signatures.ts), [pacing and publisher preferences](check-pacing.ts), [robots checks](check-robots.ts), [feed checks](check-rss.ts), [publisher and summary cases](check-rss-quality.ts), [JSON reload and cache tests](check-rss-config.ts), [store checks](check-rss-store.ts), [runtime checks](check-runtime.ts), [RSS link checks](../../scripts/check-rss-links.ts) and [publisher policy checks](check-rights.ts).
- `bun run check:previews` runs [preview and ranking checks](check-previews.ts) separately.

## Start an offline reader fixture

Use an empty storage directory. In the same shell, generate the sample publication and start the web app.

```sh
export CSBUDDY_STORAGE="$(mktemp -d)"
bun worker/tests/rss-fixture.ts
bun run build:catalog
bun run dev
```

[rss-fixture.ts](rss-fixture.ts) creates 100 articles, including 20 under Personal Blogs / Databases, and sample preview data. Keep the live worker stopped for this directory. After stopping the server, run `unset CSBUDDY_STORAGE` to return to the default store. For production-build measurements, follow the [performance guide](../../docs/performance.md).
