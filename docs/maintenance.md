# Maintaining CS Resources

For a single resource, follow the [contribution guide](../CONTRIBUTING.md). This guide covers changes to the application, catalog structure and generated data.

## From a topic file to a page

1. [The catalog reader](../data/catalog.ts) discovers each category folder and its topic files. `bun run validate` checks the [schemas](../data/schemas), folder names and summaries across topics.
2. [The site catalog](../app/catalog.ts) builds collections in display order. Within each collection the first listing for a URL wins. One detail page collects all topic memberships for that exact URL.
3. Next.js App Router renders static collection and resource pages. The short description feeds cards and search. Detail metadata uses complete sentences from the summary when they fit, with the short description as a fallback. The longer summary appears in the detail body, its `LearningResource` structured data and [Markdown](agent-access.md). The client search index excludes summaries.
4. The browser handles interactive search, filters and sorting. Radix UI supplies controls and the dark palette. Zustand persists saved URLs and the chosen view in local storage.

### Routes and SEO

| Example                                    | Source                                    |
| ------------------------------------------ | ----------------------------------------- |
| `/`, `/resources/page/2`                   | All resources and subsequent pages        |
| `/resources/interactive`                   | Category folder                           |
| `/resources/interactive/sql-practice`      | Topic filename within the category        |
| `/resources/interactive/sql-practice/free` | Topic filtered by price                   |
| `/resource/leetcode.com`                   | Detail page derived from the original URL |
| `/saved`                                   | Bookmarks in the current browser          |

A plain HTTPS root URL uses the hostname as its slug. Other URLs include a digest to distinguish paths, queries and fragments. Renaming a resource keeps its detail path stable. Changing its original URL can invalidate saved links and the old detail path.

A category with a single topic uses the category as the canonical URL for the unfiltered topic listing. The [sitemap](../app/sitemap.ts) includes canonical, nonempty public collections and canonical detail pages. When two source URLs redirect to the same material, the verified aliases in [the catalog](../app/catalog.ts) preserve both detail paths and point to a single canonical URL. Saved and empty collections use `noindex`. The site checks also cover legacy paths.

Page titles and descriptions, Open Graph tags, Twitter cards and structured data share the [SEO helpers](../app/seo.ts). Price filters and subsequent pages use examples from the current result set. The optional `searchTitle` on a category, topic or resource gives editors control over ambiguous names. Topic descriptions appear above the results and in page metadata. Category pages interleave topics so their first results cover more than one subject.

The server-rendered [footer](../app/footer.tsx) links to every category. For categories with several topics it highlights the largest topic by resource count, up to five links. New categories and resource counts come from the catalog.

### Recommendations and popular picks

[Similar resources](../app/recommendations.ts) uses shared topics, categories, distinctive description terms, platform coverage and price. It returns up to six alternatives from different hosts, excluding the current host and same-name resources.

[Popular picks](../app/popular.ts) combines [Tranco domain rankings](https://tranco-list.eu/) with catalog order and subject diversity. The carousel can show up to five distinct hosts on the first page of the archive, a category or a topic. Shared hosts such as GitHub and YouTube are excluded. Unranked sites can fill remaining slots. The ranking measures domain popularity independently of archive clicks.

## Site previews and icons

The build runs [refresh-sites.mjs](../scripts/refresh-sites.mjs) before compiling Next.js. It looks up new URLs over HTTPS, extracts optional page metadata and stores previews in [data/sites.json](../data/sites.json). It reuses cached entries on ordinary builds. New previews never replace the editorial description or summary.

For hosts without a bundled brand mark, the script tries site icons and then a Google favicon lookup using the public hostname. It stores optimized 64 × 64 WebP files in [public/favicons](../public/favicons) and removes unused generated icons. Readers load icons locally. An initial covers missing icons.

| Task | Command |
| --- | --- |
| Retry missing icons | `node scripts/refresh-sites.mjs --missing` |
| Revisit all catalog URLs | `bun run refresh:sites` |
| Check preview parsing, destination restrictions and local icons | `bun run check:previews` |
| Update the [ranking snapshot](../data/tranco.json) | `bun run refresh:ranks` |

Refresh commands can make network requests and modify the working tree. Review changed titles, redirects, icons and removed files together before committing a snapshot. Report dangerous destinations [privately](../SECURITY.md). A valid snapshot alone cannot establish that a destination still teaches the advertised material.

### Social sharing images

The [share card catalog](../app/social.ts) derives Open Graph and Twitter image URLs from the page path and displayed content. Every collection, filter, page number and resource has its own card. Editing the catalog updates affected URLs at build time. The saved page uses a generic preview to keep bookmarks private.

Next.js renders each 1200 × 630 PNG on its first request and caches the result. The [renderer](../app/og/render.tsx) uses bundled Inter fonts, local brand marks and optimized favicons. A category symbol covers missing icons. No external image service or per-resource graphics are required.

Run `bun run check:social` against the local production server to verify every page’s image tags, PNG dimensions and uniqueness. This requests every image, so the first run takes longer than a cached run.

## Import several resources

Use [merge_resources.mjs](../scripts/merge_resources.mjs) for batches targeting existing topics. Prepare a temporary JSON object outside the catalog tree. Each key is a category ID and topic ID separated by a slash. Each value is an array of complete [resource objects](../CONTRIBUTING.md#required-fields).

```json
{
  "interactive/sql-practice": [
    {
      "name": "Example SQL Lab",
      "url": "https://example.org/sql",
      "description": "Practice SQL joins with sample orders and customers.",
      "summary": "Work through a series of SQL joins using sample orders and customers. Each exercise shows the expected rows so beginners can check how missing values affect the result.",
      "price": "free"
    }
  ]
}
```

Replace the example data and run the following from the repository root. Preview the import with `--dry-run` before applying it. The importer checks each batch against the topic schema, skips URLs already in that topic (ignoring a trailing slash) and checks summaries across the entire catalog before writing any files. Review the resulting diff.

```sh
bun run merge:resources --dry-run additions.json
bun run merge:resources additions.json
bun run validate
git diff -- data/resources
```

## Run the project checks

Use Node.js 24 and Bun. Stop any development server sharing the same build directory. From the repository root, run the following in one terminal.

```sh
bun install --frozen-lockfile
bun run validate
bun run check:search
bun run build
bun run check:previews
bun run format:check
bun run lint
bun run start
```

In a second terminal, run both checks against the production server.

```sh
bun run check:site
bun run check:agents
```

The default test target is `http://127.0.0.1:3000`. To use another port, start with `bun run start -p 3217` and set `SITE_URL=http://127.0.0.1:3217` in the test terminal. The [site checks](../scripts/check-site.mjs) cover canonical URLs, metadata, structured summaries, sitemap coverage, resource links and recommendations. The [agent checks](../scripts/check-agents.mjs) cover discovery, Markdown and MCP.

For a local browser regression check, run `bun x playwright install chromium` once, then `bun run check:scrolling` against the running server. It checks pagination without JavaScript, preference persistence, keyboard focus, history navigation, responsive layout and the number of cards in the DOM.

[CI](../.github/workflows/ci.yml) runs the checks on GitHub. The separate [overlap workflow](../.github/workflows/open-pr-overlap.yml) warns about files or new resource URLs shared with other open pull requests. Review these warnings for conflicts.

## Deployment

Set `NEXT_PUBLIC_SITE_URL` before building to override the [default origin](../app/shared.ts). This sets canonical links, social image URLs, the sitemap, agent endpoints and the URL copied by the sidebar card. `SITE_URL` only selects the server used by verification scripts.

[Vercel](../vercel.json) runs the ranking refresh before the regular build. Failed ranking downloads keep the previous snapshot. Local builds use the bundled snapshot unless you explicitly refresh it. Umami loads only when `VERCEL_ENV` is `production`. For a fork, review the repository links in [shared.ts](../app/shared.ts), GitHub forms and analytics settings in [layout.tsx](../app/layout.tsx).

## RSS reader

The `/rss` page lists recent posts from Articles & Research. The first 24 cards are rendered at build time. The browser fetches the static `/rss/posts.json` index for filtering. Read URLs and saved cards use the separate `cs-resources-rss` browser storage key.

Run `bun run refresh:rss` to refresh known feeds and discover new catalog URLs. Use `bun run refresh:rss --retry` to revisit missing or failed feeds. Discovery checks same-domain RSS and Atom links and common feed paths. Requests use public HTTPS addresses, bounded redirects, timeouts and a 3 MiB feed limit. A failed refresh retains the last valid entries. The snapshot keeps up to 20 posts per feed. Only a changed post snapshot advances the displayed update time.

The Refresh RSS workflow runs at minute 17 every six hours UTC. The Monday 00:17 run retries missing feeds. It validates both generated JSON files before committing changes to main. The repository must permit the workflow token to push to main and Vercel must deploy that branch. Check the first scheduled run and its production deployment after enabling the workflow.

Run `bun run check:rss` offline to test parsing and snapshot integrity, then `bun run check:rss-ui` with Playwright Chromium against a running production preview. Neither command refreshes feeds.
