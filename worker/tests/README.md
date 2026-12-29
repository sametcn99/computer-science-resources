# Worker regression checks and fixtures

Run from the repository root. The worker checks are standalone Bun scripts.

- `bun run check:rss` runs [signature verification and key persistence](check-signatures.ts), [pacing and publisher preferences](check-pacing.ts), [robots checks](check-robots.ts), [feed checks](check-rss.ts), [publisher and summary cases](check-rss-quality.ts), [JSON reload and cache tests](check-rss-config.ts), [store checks](check-rss-store.ts), [runtime checks](check-runtime.ts), [RSS link checks](../../scripts/check-rss-links.ts) [publisher policy checks](check-rights.ts) and [RSS indexing tests](check-rss-search.ts).
- `bun run check:discovery` checks query parity, publishing, expiry, grouped stories and publisher calendars. Run `bun run check:discovery-ui` against the local production build with the fixture below and `SITE_URL` pointing at that server.
- `bun run check:previews` runs [preview and ranking checks](check-previews.ts) separately.

## Try the discovery features locally

For a short walkthrough, use [the discovery fixture](discovery-fixture.ts). Its 21 fictional articles include all five developer queries from the palette and one syndicated pair. The reserved `.example` article addresses do not resolve. Catalog links still point at real sites.

```sh
export CSBUDDY_STORAGE="$(mktemp -d)"
export UMAMI_SCRIPT_URL="" UMAMI_WEBSITE_ID=""
bun --no-env-file worker/tests/discovery-fixture.ts
bun run build:catalog
bun run dev --hostname 127.0.0.1
```

Open [Start](http://127.0.0.1:3000/start), press Ctrl/⌘ K and search for `"transactional outbox" language:typescript`. Both articles appear. Open RSS → Display → Group duplicate stories. Expanding the result shows the second publisher. Use `docker networking source:personal-blog` to try a publisher filter. For automated browser checks use the 100-article fixture below in a different directory. Stop the preview and unset the three variables afterwards.

## Start an offline reader fixture

Use an empty storage directory. In the same shell, generate the sample publication and start the web app.

```sh
export CSBUDDY_STORAGE="$(mktemp -d)"
bun worker/tests/rss-fixture.ts
bun run build:catalog
bun run dev
```

[rss-fixture.ts](rss-fixture.ts) creates 100 articles, including 20 from a DEV.to author under Personal Blogs / Databases, and sample preview data. The eligible excerpt includes a synthetic email address for the reader and article hydration checks. One article qualifies for the RSS sitemap and the other 99 have short excerpts. Keep the live worker stopped for this directory. After stopping the server, run `unset CSBUDDY_STORAGE` to return to the default store. For production-build measurements, follow the [performance guide](../../docs/performance.md).
