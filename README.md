# CSBuddy

[Home](https://csbuddy.dev/) · [Browse the archive](https://csbuddy.dev/resources) · [About CSBuddy](https://csbuddy.dev/about) · [Public analytics](https://csbuddy.dev/analytics) · [API reference](https://csbuddy.dev/api-reference) · [Suggest a learning collection](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml) · [Correct an entry](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml) · [Request resource removal](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource-removal.yml)

CSBuddy is an open-source archive and RSS reader for people learning computer science. Browse [personal blogs by subject](https://csbuddy.dev/resources/articles-research/personal-blogs), [read recent posts](https://csbuddy.dev/rss) or explore [technical articles and research](https://csbuddy.dev/resources/articles-research).

## Why I built CSBuddy

I prefer reading technical articles to watching videos. Some of the pieces I learn the most from are on personal blogs, where developers write about a problem they ran into and walk through how they solved it.

I kept running into a problem of my own. I could search for a specific error, but I had a much harder time finding people who regularly wrote about the subjects I cared about. So I started collecting their blogs in one place.

I made that collection public so you could find a writer you’d never heard of, explore their archives and follow what they publish next. That’s where more of my work on CSBuddy is going these days. If there’s a blog with multiple technical articles you keep coming back to, [I’d love to hear about it](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml).

The community also maintains a collection of English-language courses, exercises, labs, interview practice and projects. Each listing includes a summary, pricing, topics and related resources. Try the reading paths for [AI and machine learning](https://csbuddy.dev/resources/articles-research/personal-blogs/ai) or [web development](https://csbuddy.dev/resources/articles-research/personal-blogs/web) to choose a first article.

[Reader guide](docs/reader.md) · [Run locally](#run-locally) · [Contribute](#contribute) · [All project guides](#project-guides)

## Developer access

A [WebMCP browser agent](docs/agent-access.md#page-tools-and-previews) can show comparisons, prepare a collection or study plan and try RSS filters. Review the result before saving. Use `view=compact` for short resource and article lists or `scope=topics` for RSS topic counts.

On the RSS page, [Connections WebMCP tools](docs/agent-access.md#browser-tools-for-rss-connections) can preview recipes, prepare drafts and diagnose delivery failures with your permission.

Public catalog, RSS and project data are also available as JSON. The API reference includes [account-free webhook management and private feeds](docs/rss-connections.md#management-api). [Explore the API in Scalar](https://csbuddy.dev/api-reference) or [download the OpenAPI document](https://csbuddy.dev/openapi.json).

## Find a resource

| I want to… | Start here |
| --- | --- |
| Find a course or practice problem | Browse [Video Courses](https://csbuddy.dev/resources/courses/video-courses), try [free SQL practice](https://csbuddy.dev/resources/interactive/sql-practice/free) or [compare prices by topic](https://csbuddy.dev/about#coverage). |
| Search a topic | Press `Ctrl+K` or `⌘K`. Try `postgresql indexing type:benchmark`, `tech:k8s` or a URL. Choose **Library** for private notes and saved links. See [search operators and actions](docs/reader.md#search-across-everything). |
| Resume reading | Open [Start](https://csbuddy.dev/start) for your queue and changes since the last visit. Press `Alt+J` for an unread suggestion. [Review queue controls](docs/reader.md#build-a-reading-queue). |
| Set up a personal homepage | Choose a [Start layout](docs/reader.md#personalize-start), pin links, study a topic or check publisher coverage. Optional offline access and a new-tab package are available. |
| Format or convert data | Open [Developer tools](https://csbuddy.dev/tools) or press `Ctrl+K` or `⌘K` and type `json` under **All** or **Tools**. Search 892 browser-local utilities or filter for 178 WebAssembly tools. [Inspect inputs, reuse presets and save local projects](docs/reader.md#adjust-a-tool-and-reuse-its-settings). [Query JSON with jq](https://csbuddy.dev/tools/jq), [merge PDFs](https://csbuddy.dev/tools/pdf-merge), [render SVG to PNG](https://csbuddy.dev/tools/svg-png) or [design and export favicons](https://csbuddy.dev/tools/favicon-pack) with selectable sizes and ready-to-use HTML or Next.js metadata. |
| Compare coverage | Open a publisher’s activity calendar or opt into [duplicate story grouping](docs/reader.md#compare-publishers-and-copies) under RSS **Display**. |
| Explore a publisher | Open a card for the summary, source preview when available, similar resources and recent posts. Choose **View in RSS** to continue in the reader. |
| See more CSBuddy in search | [Set your preferences in Google, Brave Search or Kagi](docs/reader.md#see-more-csbuddy-in-search). |
| Follow a subject | Open [Personal Blogs](https://csbuddy.dev/resources/articles-research/personal-blogs), then [save a filtered RSS view](docs/reader.md#follow-a-subject). |
| Manage your library | [My profile](https://csbuddy.dev/profile) keeps favorites, posts, follows, notes, comparisons, collections and [versioned backups](docs/reader.md#export-a-local-library) in this browser. |
| Filter the feed | Open [Hacker News](https://csbuddy.dev/rss?topic=Hacker%20News) or [DEV.to](https://csbuddy.dev/rss?topic=DEV.to) in one click. Save combinations in **Feed views** and choose a layout in **Display**. |
| Catch up on popular posts | Open [Most Opened](https://csbuddy.dev/rss?view=most-read&window=7d). Website opens of the same article in one browser count once per 30-minute window. Choose **Details** for total opens since publication, related posts and learning resources. Selected [RSS details](docs/maintenance.md#rss-search-visibility) can appear in search during the 30-day article window. |
| Move saved items | Use **All resources → Import & export**. [Back up bookmarks and saved posts](docs/reader.md#back-up-saved-items) before clearing site data. |

Numbered pages show up to 24 cards or stacks in editorial order, with at most 96 resources. Open a stack to browse entries from one host. Follow the continuation link if a host spans pages. Select **Popularity** for the latest ranking or switch on **Infinite scroll** for continuous browsing. Resources and RSS share the **Stack by source** preference. See [keyboard controls and accessibility](ACCESSIBILITY.md).

## Follow updates

- [Read RSS](https://csbuddy.dev/rss) in the browser. **New resource** posts announce catalog additions. Resource cards show **NEW** for seven days.
- [Follow the official Telegram channel](https://t.me/CSBuddy_feed) for grouped posts and [Most Read reports](docs/telegram.md#most-read-reports).
- [Check a public URL](https://csbuddy.dev/bot#check) for catalog membership, RSS, Atom and JSON Feed discovery, per-feed permissions and resource suggestions.
- [Add CSBuddy to Discord](https://csbuddy.dev/#discord-bot) and run `/csbuddy subscribe` in each destination. [Choose channels, filters and reports](docs/discord.md).
- [Create a personal feed or webhook](docs/rss-connections.md) for your own reader or app. Hosted runs continuously and its delivery service can decrypt provider credentials. [Private](docs/private-connections.md) keeps credentials on your device and requires a running client.

## Contribute

Missing a utility in the [Developer Toolbox](https://csbuddy.dev/tools)? [Suggest a tool](https://github.com/sametcn99/computer-science-resources/issues/new?template=tool.yml) with a small fictional input and the result you expect.

All learning material must be available in English. We accept multi-video courses, educational playlists and channels devoted exclusively to English instruction. Single videos and news, entertainment or mixed channels are excluded. An English educational playlist from such a channel can qualify on its own. See the [video submission rules](CONTRIBUTING.md#video-courses-playlists-and-channels).

For [new community submissions](CONTRIBUTING.md#new-community-submissions), propose an English collection, platform, publication or structured course. Show two independently useful computing materials and their different learning goals. A single guide, lab, exercise, article, project or simulation stays out of scope even with several steps or downloads. The [issue workflow](docs/editorial-workflow.md#check-new-community-submissions) fills missing labels and review fields from the suggestion. Existing entries and earlier proposals are unaffected.

You can [suggest a collection](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml) without writing JSON. To submit a pull request, choose a category in [data/resources](data/resources) and edit the relevant file in its `topics/` folder.

For personal writing, choose a subject under [Personal Blogs](data/resources/articles-research/topics/personal-blogs/). The archive combines these files into one browsable topic under Articles & Research.

For example, [SQL & Database Practice](data/resources/interactive/topics/sql-practice.json) contains the entries for that topic. Each entry has a name, URL, UTC addition timestamp (`addedAt`), contributor (`addedBy`), short description, detailed summary and price. Resource pages show **Added by** beside the domain. GitHub suggestions link the contributor’s avatar, username and issue number to the original issue. Editorial additions show `csbuddy` as plain text. A short note below the summary identifies publications that regularly cover their own products, even without RSS. When a reviewed feed regularly covers the publisher’s own products, **Latest from** includes a short note above the posts. An optional `exercise` appears under **Try this exercise** on the resource page and in the detail API. The build generates the pages, search index, recommendations and agent views. The sitemap reads verified page dates from SQLite. The worker maintains those dates and provider rankings automatically.

For the RSS reader, report [missing updates](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss.yml), [incorrect sources](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-source.yml), [unwanted or filtered posts](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-content.yml) or [article details and duplicates](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-metadata.yml). Include a publisher name and a public example. You can request an RSS exclusion while keeping the resource in the archive.

[Follow the contribution guide](CONTRIBUTING.md) for a copyable example, selection criteria and validation steps.

## Repository layout

| Directory | Responsibility |
| --- | --- |
| [`web/`](web) | Next.js pages, API routes, frontend components, public assets and the catalog compiler |
| [`worker/`](worker) | RSS and metadata jobs, runtime schema migrations and worker tests |
| [`discord/`](discord/README.md) | Discord Gateway, interactive channel settings and independent delivery queues |
| [`telegram/`](telegram/README.md) | Optional official channel publisher and durable delivery queue |
| [`webhooks/`](webhooks) | RSS Connections, personal feeds and webhook delivery |
| [`connections/`](connections) | Private client for local filtering, feeds, delivery and encrypted backups |
| [`vault-sync/`](vault-sync) | Optional encrypted snapshot sync and delivery leases for Private clients |
| [`security/`](security) | Hosted key provisioning, migration and service authentication |
| [`shared/`](shared) | Catalog model, search primitives, connection settings and read-only runtime access |
| [`data/`](data) | Editorial resources, [RSS settings](data/rss/README.md), [redirects](data/resource-moves.json), pricing and JSON schemas |
| [`scripts/`](scripts) | Repository checks, imports, benchmarks and the Compose smoke test |
| [`docs/`](docs) | Architecture, maintenance and agent access guides |

## Run locally

Use Bun 1.5.0 (supported range `>=1.5.0 <2`), matching [CI](.github/workflows/ci.yml). Install dependencies and start the development app from the repository root.

```sh
bun install --frozen-lockfile
bun run validate
bun run build:catalog
bun run dev
```

Open [Resources](http://localhost:3000/resources) and search for `SQL`. Try [Start](http://localhost:3000/start) for a lightweight dashboard. Run `bun run check:discovery` for isolated discovery tests and `bun run check:discovery-ui` against the local 100-post fixture. Rebuild the catalog after editing resource data. Stop the development server before switching modes or running `bun run build` followed by `bun run start` for a production preview.

### Choose a local data source

| Goal | After installing dependencies and building the catalog |
| --- | --- |
| Browse resources or preview [the guides](http://localhost:3000/docs) | `bun run dev` starts the web app. An empty RSS reader is expected on a fresh checkout. |
| Test RSS without fetching publishers | [Create a temporary 100-post fixture](worker/tests/README.md#start-an-offline-reader-fixture) and start the web app with the same storage path. |
| Test a webhook locally | Run `CONNECTIONS_FIXTURE=1 bun run dev:connections`. Follow the [local receiver walkthrough](docs/rss-connections.md#run-locally) on port 3010. |
| Discover live feeds and refresh metadata | Run `bun run worker` alongside `bun run dev` with the same `CSBUDDY_STORAGE` (default `.storage`). The worker contacts publishers and writes persistent data. |

### Docker Compose

Start the production services with [compose.yaml](compose.yaml). RSS Connections is enabled by default. Both channel publishers also start. Leave their bot tokens unset for a local preview.

```sh
docker compose up -d --build
docker compose ps
```

Route your reverse proxy to `app:3000`. Compose keeps all ports internal. For a local Docker preview without a proxy, use the following commands instead.

```sh
export NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000
docker compose up -d --build worker webhooks connections-auth connections-delivery vault-sync
docker compose run --build --rm -p 127.0.0.1:3000:3000 app
```

Open [the local reader](http://127.0.0.1:3000/rss). After stopping the preview, run `docker compose down` to stop the background services and preserve all volumes. Unset `NEXT_PUBLIC_SITE_URL` before building for a different origin.

See the [rolling deployment steps](docs/maintenance.md#production-rolling-deployments) to publish on `csbuddy.dev`.

## Project guides

Browse the [documentation homepage](https://csbuddy.dev/docs) or open `/docs` on a local build. Each Markdown file under `docs/` becomes a static page on the next build.

| Guide | What it covers |
| --- | --- |
| [Reader guide](docs/reader.md) | Follow a subject, use Most Opened and back up saved items |
| [Discord bot](docs/discord.md) | Subscribe a channel, tune filters and operate the bot |
| [Official Telegram channel](docs/telegram.md) | Understand grouped articles, reports and the pinned index |
| [Private Connections](docs/private-connections.md) | Set up a local sender, restore a vault and switch devices |
| [Publisher requests](docs/publisher-requests.md) | Handle corrections, excerpt limits and removals across delivery channels |
| [Contributing](CONTRIBUTING.md) | Add or correct a resource, topic or category on GitHub |
| [Editorial workflow](docs/editorial-workflow.md) | Follow a resource or RSS report from submission and review to publication, verification and recovery |
| [RSS & Atom quality](docs/rss-quality.md) | Choose a report form, review evidence and test an editorial rule |
| [RSS Connections](docs/rss-connections.md) | Webhook setup, filters, payloads, delivery history, access recovery and expiry |
| [Architecture](docs/architecture.md) | System boundaries, build and runtime data flows, public interfaces and deployment |
| [Maintenance](docs/maintenance.md) | Next.js routes, SEO, previews, popularity rankings, checks and deployment |
| [Performance tests](docs/performance.md) | Run the system benchmark, inspect edge cases and review an HTML report from a local production build |
| [Public analytics](https://csbuddy.dev/analytics) | Anonymous traffic, full loads, in-app views, document response codes, browser clicks, RSS redirects and article open diagnostics |
| [Catalog analytics](docs/catalog-analytics.md) | Unique resource URLs, pages per registered domain, pricing and coverage of the bundled ranking data |
| [Agent access](docs/agent-access.md) | Markdown, catalog discovery, search, A2A, WebMCP, remote MCP and verification |
| [Accessibility](ACCESSIBILITY.md) | Keyboard use, reduced motion, testing and reporting barriers |
| [Security](SECURITY.md) | Private reports about vulnerabilities and harmful destinations |
| [Code of conduct](CODE_OF_CONDUCT.md) | Community standards and reporting |

[Report a documentation issue](https://github.com/sametcn99/computer-science-resources/issues/new?template=documentation.yml). For problems with [search and filters](https://github.com/sametcn99/computer-science-resources/issues/new?template=search.yml), [Profile](https://github.com/sametcn99/computer-science-resources/issues/new?template=profile.yml) or [backup and recovery](https://github.com/sametcn99/computer-science-resources/issues/new?template=backup.yml), use a fictional example and keep your files private. For navigation or display issues, [report a site bug](https://github.com/sametcn99/computer-science-resources/issues/new?template=bug.yml).

## Sponsorship

Sponsorship helps cover hosting, archive maintenance and the RSS reader. Support development through [GitHub Sponsors](https://github.com/sponsors/sametcn99) or [preview the Resources and RSS placements](https://csbuddy.dev/sponsor#placements). Workshops, scholarships, tools and other opportunities are welcome if they relate to computer science. Sponsorship never affects catalog selection or ranking.

## Publisher and reader policies

CSBuddyBot checks [robots.txt rules](https://csbuddy.dev/bot#robots) before fetching RSS, Atom and JSON Feed sources, pages and icons. Publishers can [build their own rules](https://csbuddy.dev/bot#preferences), [verify Ed25519 request signatures](https://csbuddy.dev/bot#verify) and see [seven-day totals](https://csbuddy.dev/bot/status.json). Run `bun run audit:crawler` for an offline impact assessment using local mappings and cached rules.

[For publishers](https://csbuddy.dev/publishers) · [CSBuddyBot](https://csbuddy.dev/bot) · [Copyright and private removal requests](https://csbuddy.dev/copyright) · [Privacy](https://csbuddy.dev/privacy) · [Terms](https://csbuddy.dev/terms)

Operators can [review requests and suppress RSS entries](docs/publisher-requests.md). For a preview, run `bun run rss:remove --publisher blog.example.org --dry-run` against a configured worker store.

## Local reading tools

Choose **Organize** on a resource or RSS post to add a note and file the link in one or more collections. The [reader guide](docs/reader.md#my-profile) covers comparisons, recent resources, keyboard navigation, offline access and recovery. Add an address manually in **Profile → Personal links**.

## License and attribution

Browse [Licenses and notices](https://csbuddy.dev/notices) by component, version or license. The index includes the project, runtime, artwork, fonts, browser engines, application packages, development tools and platform variants. Each entry links to the license texts and shows the original notice files available in the build.

CSBuddy, including its application code and [curated resource catalog](data/resources), is distributed under the [GNU Affero General Public License v3.0 only](LICENSE). Brand artwork comes from [Simple Icons](https://simpleicons.org/) (CC0). External learning materials, previews, icons and trademarks remain subject to their owners’ terms.

The software and original catalog license does not extend to third-party articles, titles, bylines, excerpts, publisher metadata or logos. Access through an API, agent tool, RSS feed or delivery service grants no additional rights to third-party content. Retain attribution and check the original terms before reuse.
