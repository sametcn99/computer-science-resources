# CSBuddy

[Home](https://csbuddy.dev/) · [Browse the archive](https://csbuddy.dev/resources) · [About CSBuddy](https://csbuddy.dev/about) · [API reference](https://csbuddy.dev/api-reference) · [Suggest a resource](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml) · [Correct an entry](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml) · [Request resource removal](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource-removal.yml)

CSBuddy is an open-source archive and RSS reader for people learning computer science. Browse [personal blogs by subject](https://csbuddy.dev/resources/articles-research/personal-blogs), [read recent posts](https://csbuddy.dev/rss) or explore [technical articles and research](https://csbuddy.dev/resources/articles-research).

## Why I built CSBuddy

I prefer reading technical articles to watching videos. Some of the pieces I learn the most from are on personal blogs, where developers write about a problem they ran into and walk through how they solved it.

I kept running into a problem of my own. I could search for a specific error, but I had a much harder time finding people who regularly wrote about the subjects I cared about. So I started collecting their blogs in one place.

I made that collection public so you could find a writer you’d never heard of, explore their archives and follow what they publish next. That’s where more of my work on CSBuddy is going these days. If there’s a blog you keep coming back to, [I’d love to hear about it](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml).

The community also maintains a collection of English-language courses, exercises, labs, interview practice and projects. Each listing includes a summary, pricing, topics and related resources.

## Developer access

On the RSS page, [Connections WebMCP tools](docs/agent-access.md#browser-tools-for-rss-connections) can preview recipes, prepare drafts and diagnose delivery failures with your permission.

Public catalog, RSS and project data are also available as JSON. The API reference includes [account-free webhook management and private feeds](docs/rss-connections.md#management-api). [Explore the API in Scalar](https://csbuddy.dev/api-reference) or [download the OpenAPI document](https://csbuddy.dev/openapi.json).

## Find a resource

- **Browse by topic.** Expand a sidebar category to see its topics. Under **Articles & Research → Personal Blogs**, choose a subject or select **All** to browse the entire collection. The first page highlights popular resources when picks are available.
- **Learn by watching.** Browse [Video Courses](https://csbuddy.dev/resources/courses/video-courses), [Video Lectures](https://csbuddy.dev/resources/university/video-lectures) or [Video Projects](https://csbuddy.dev/resources/practice-projects/video-projects). Other subjects have their own video topics.
- **Pick a starting point.** Try the [free SQL guide](https://csbuddy.dev/resources/interactive/sql-practice/free), compare [system design examples](https://csbuddy.dev/resources/interview/system-design) or choose a [container lab](https://csbuddy.dev/resources/devops/container-kubernetes). [Compare pricing by topic](https://csbuddy.dev/about#coverage).
- **Search within a collection.** Press `Ctrl+K` or `⌘K` and try `free python`, `k8s` or a site URL. Choose **Search all resources** to carry a query beyond the current category, topic, subtopic or saved list.
- **Choose how to browse.** Numbered pages show up to 24 cards or stacks in editorial order, with at most 96 resources. Open a stack to see the entries from one host on that page. Follow the continuation link above the results when a host spans pages. Choose **Popularity** for the latest available ranking. Turn on **Infinite scroll** beside the sorting controls for a continuous list. Resources and RSS group consecutive cards from the same source by default. Stacks show the total number of items. In groups of two to five, dots show which card is visible. The active dot fills until the next card appears and pauses with the preview. Select a stack to see its cards, or turn off **Stack by source** in either toolbar. The browser remembers your choices.
- **Explore resources.** Filter by price, switch between grid and list views, or open a card to read the summary and explore similar resources. When a resource has recent posts, use the RSS icon beside the bookmark to open its posts in the reader. Choose **Load more similar resources** for up to six more suggestions and their recent posts. Expand **Source preview** when available to read the publisher’s own wording without leaving the page. **Visit website** opens the original site in a new tab.
- **Read recent posts.** Resource pages show up to six RSS posts from the resource and six from similar resources when available. Open a headline to read its CSBuddy post page or choose **View in RSS** to browse the featured publishers. After loading more suggestions, use **Show more posts** to expand the list.
- **Ask your AI agent.** [Preview four agent tasks](https://csbuddy.dev/#ai-agents) and copy a browser prompt, or open the robot button in the header. Copy the archive URL or [copy a ready-to-use prompt](docs/agent-access.md#share-the-archive) and paste it into your agent.
- **[Follow the RSS feed](https://csbuddy.dev/rss).** New catalog entries appear as **New resource** posts from CSBuddy. Resource cards show **NEW** for seven days after addition. Search article titles, summaries, topics and publishers. In **Filters → Personal Blogs**, select one or more subjects. **Views → Personal Blogs** offers a 30-day view for each subject. Combine topic, source and date filters, then use **Views** to open a recommended view like Hacker News today or Security this week, or save your current selection. Enable **Infinite scroll** to fetch the next batch as you reach the end, or use **Load more**. Long feeds render the rows around your scroll position in grid, list and compact views. The worker checks for RSS and Atom feeds across all resource categories. Site-wide posts can appear under the publisher’s name while the course or exercise stays in the catalog. Hacker News discussion links and Google Research topic labels appear separately from article summaries. The reader shows up to 20 dated posts per feed from the last 30 days. Read status, saved posts and saved views stay in this browser.
- **[Most Read](https://csbuddy.dev/rss?view=most-read&window=7d).** Switch between the last 24 hours and the last seven days on the homepage. The top five articles are ranked by opens, with a summary for the leading story. A visit to Details and a tracked click through to the publisher each count as one open. Successful shares and RSS bookmark additions have separate anonymous counts. **View all most read articles** opens the RSS reader for the selected period. Titles open the publisher directly. Choose **Details →** on an RSS card or homepage ranking to see the feed summary, more from the publisher, related posts from other publishers, learning resources and local save and share controls. Article pages and anonymous counts expire 30 days after publication. Saved copies remain in your browser.
- **[Follow CSBuddy on Telegram](https://t.me/CSBuddy_feed).** Queued articles from the same publisher share one expandable message. Get [daily and weekly Most Read reports](docs/telegram.md#most-read-reports) based on CSBuddy opens. The optional pinned channel index groups topics and active publishers by hashtag. See the [publisher setup](docs/telegram.md) for self-hosting.
- **[Add CSBuddy to Discord](https://csbuddy.dev/#discord-bot).** Run `/csbuddy subscribe` in each channel. Pick topics, publishers and keywords for articles, resource announcements and daily or weekly rankings. See the [Discord guide](docs/discord.md).
- **Try [RSS Connections](docs/rss-connections.md).** Run `bun run dev:connections` after setting up the catalog. Open [the local RSS reader](http://127.0.0.1:3010/rss) and choose **Connections** to start from a recipe, create a personal RSS, Atom or JSON Feed subscription, or send matching articles to a webhook without an account. Use [Most Read](docs/rss-connections.md#most-read) for a ranked feed, daily Telegram highlights or a weekly Slack engineering digest. Share a [recipe](docs/rss-connections.md#share-a-recipe) or transfer private keys through **Import**. Use **Import → Recover with webhook** to replace a lost key or follow the unsubscribe link on a delivery to stop it.
- **Save a resource.** Bookmarks and view preferences stay in the current browser. Turn on **Saved** in **All resources** to filter your bookmarks by search or price. Open **Import & export** there to download links and saved RSS articles as Markdown or JSON, or preview and merge a JSON backup. Undo a removal from the notification.
- **Return to a search.** Pin up to three topics or searches, then press Ctrl+K or ⌘K with the search field empty to resume or forget them. The browser does not automatically record search history in the pin list.
- **Focus on one publisher.** Choose its name in an article card, then open **Views** to save the filter. Undo a bulk read action without resetting previously read posts. **Stop after this batch** pauses automatic loading for the current visit.

See [keyboard controls and accessibility](ACCESSIBILITY.md) for search shortcuts, navigation and slideshow controls.

## Contribute

All learning material must be available in English. We accept multi-video courses, educational playlists and channels devoted exclusively to English instruction. Single videos and news, entertainment or mixed channels are excluded. An English educational playlist from such a channel can qualify on its own. See the [video submission rules](CONTRIBUTING.md#video-courses-playlists-and-channels).

You can [suggest a link](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml) without writing JSON. To submit a pull request, choose a category in [data/resources](data/resources) and edit the relevant file in its `topics/` folder.

For personal writing, choose a subject under [Personal Blogs](data/resources/articles-research/topics/personal-blogs/). The archive combines these files into one browsable topic under Articles & Research.

For example, [SQL & Database Practice](data/resources/interactive/topics/sql-practice.json) contains the entries for that topic. Each entry has a name, URL, UTC addition timestamp (`addedAt`), short description, detailed summary and price. An optional `exercise` appears under **Try this exercise** on the resource page and in the detail API. The build generates the pages, search index, recommendations and agent views. The sitemap reads verified page dates from SQLite. The worker maintains those dates and provider rankings automatically.

For the RSS reader, report [missing updates](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss.yml), [incorrect sources](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-source.yml), [unwanted or filtered posts](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-content.yml) or [article details and duplicates](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-metadata.yml). Include a publisher name and a public example. You can request an RSS exclusion while keeping the resource in the archive.

[Follow the contribution guide](CONTRIBUTING.md) for a copyable example, selection criteria and validation steps.

## Repository layout

| Directory | Responsibility |
| --- | --- |
| [`web/`](web) | Next.js pages, API routes, frontend components, public assets and the catalog compiler |
| [`worker/`](worker) | RSS and metadata jobs, runtime schema migrations and worker tests |
| [`discord/`](discord) | Discord Gateway, interactive channel settings and independent delivery queues |
| [`telegram/`](telegram) | Optional official channel publisher and durable delivery queue |
| [`webhooks/`](webhooks) | RSS Connections, personal feeds and webhook delivery |
| [`shared/`](shared) | Catalog model, search primitives, connection settings and read-only runtime access |
| [`data/`](data) | Editorial resources, [RSS settings](data/rss/README.md), [redirects](data/resource-moves.json), pricing and JSON schemas |
| [`scripts/`](scripts) | Repository checks, imports, benchmarks and the Compose smoke test |
| [`docs/`](docs) | Architecture, maintenance and agent access guides |

## Run locally

Use Bun 1.4.5 or later, matching [CI](.github/workflows/ci.yml). Install dependencies and start the development app from the repository root.

```sh
bun install --frozen-lockfile
bun run validate
bun run dev
```

Open [localhost:3000](http://localhost:3000). Stop the development server before running `bun run build` and `bun run start` for a production preview.

Use [Private Connections](docs/private-connections.md) to run delivery on your own device with optional end-to-end encrypted sync. Hosted runs continuously on CSBuddy and the delivery service can decrypt credentials.

Start the production services with [compose.yaml](compose.yaml). RSS Connections is enabled by default.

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

See the [Coolify deployment steps](docs/maintenance.md#deployment) to publish on `csbuddy.dev`.

## Project guides

Browse the [documentation homepage](https://csbuddy.dev/docs) or open `/docs` on a local build. Each Markdown file under `docs/` becomes a static page on the next build.

| Guide | What it covers |
| --- | --- |
| [Contributing](CONTRIBUTING.md) | Add or correct a resource, topic or category on GitHub |
| [Editorial workflow](docs/editorial-workflow.md) | Follow a resource or RSS report from submission and review to publication, verification and recovery |
| [RSS quality](docs/rss-quality.md) | Choose a report form, review evidence and test an editorial rule |
| [RSS Connections](docs/rss-connections.md) | Webhook setup, filters, payloads, delivery history, access recovery and expiry |
| [Architecture](docs/architecture.md) | System boundaries, build and runtime data flows, public interfaces and deployment |
| [Maintenance](docs/maintenance.md) | Next.js routes, SEO, previews, popularity rankings, checks and deployment |
| [Performance tests](docs/performance.md) | Reproduce navigation, API and agent measurements on a local production build |
| [Catalog analytics](docs/catalog-analytics.md) | Unique resource URLs, pages per registered domain, pricing and coverage of the bundled ranking data |
| [Agent access](docs/agent-access.md) | Markdown, catalog discovery, search, A2A, WebMCP, remote MCP and verification |
| [Accessibility](ACCESSIBILITY.md) | Keyboard use, reduced motion, testing and reporting barriers |
| [Security](SECURITY.md) | Private reports about vulnerabilities and harmful destinations |
| [Code of conduct](CODE_OF_CONDUCT.md) | Community standards and reporting |

For search, navigation or display issues, [report a site bug](https://github.com/sametcn99/computer-science-resources/issues/new?template=bug.yml).

## Sponsorship

Sponsorship helps cover hosting, archive maintenance and the RSS reader. Support development through [GitHub Sponsors](https://github.com/sponsors/sametcn99) or [preview the Resources and RSS placements](https://csbuddy.dev/sponsor#placements). Workshops, scholarships, tools and other opportunities are welcome if they relate to computer science. Sponsorship never affects catalog selection or ranking.

## Publisher and reader policies

[For publishers](https://csbuddy.dev/publishers) · [Copyright and private removal requests](https://csbuddy.dev/copyright) · [Privacy](https://csbuddy.dev/privacy) · [Terms](https://csbuddy.dev/terms)

Operators can [review requests and suppress RSS entries](docs/publisher-requests.md). For a preview, run `bun run rss:remove --publisher blog.example.org --dry-run` against a configured worker store.

## License and attribution

CSBuddy, including its application code and [curated resource catalog](data/resources), is distributed under the [GNU Affero General Public License v3.0 only](LICENSE). Brand artwork comes from [Simple Icons](https://simpleicons.org/) (CC0). External learning materials, previews, icons and trademarks remain subject to their owners’ terms.

The software and original catalog license does not extend to third-party articles, titles, bylines, excerpts, publisher metadata or logos. Access through an API, agent tool, RSS feed or delivery service grants no additional rights to third-party content. Retain attribution and check the original terms before reuse.
