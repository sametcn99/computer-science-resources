# Find resources and follow new articles

Use [Resources](/resources) to find a course, exercise or blog. Open the [RSS reader](/rss) to see what publishers have posted recently. You can save both kinds of links in this browser and [move them together](#back-up-saved-items).

## Narrow a search

Try [SQL practice without signup](/resources?q=SQL+practice+without+signup). **More filters** lets you choose a level, format, environment, account requirement or other available attributes. Remove a chip to widen the search. Specific filters omit unknowns. Labels come from catalog annotations and text matches. Check the source for current terms. In **Learning details and access**, review the available information, compare up to four resources or report a broken link. The report opens a draft on GitHub for you to review.

Start with [free SQL exercises](/resources/interactive/sql-practice/free) for a guided sequence. On the first page of a price filter, look below the results to compare other available prices and resource counts.

## Follow a subject

1. Open [Personal Blogs](/resources/articles-research/personal-blogs) and choose **Databases**. Open a resource to see its summary, related resources and any recent posts. **Visit website** takes you to the original site.
2. For a broader reading list, open [database posts from the last seven days](/rss?topic=Personal%20Blogs%20%2F%20Databases&days=7). To build this view yourself, start from **All** in RSS, open **Filters**, choose **Personal Blogs → Databases** and **Last 7 days**, then **Apply filters**.
3. Open **Feed views**, enter `Database reading` under **Save current view** and choose **Save view**. Select the name next time to run the same filters against the latest posts. The seven-day window moves with you.
4. To see only posts you have yet to open, switch to **Unread**. To keep a particular post, use its bookmark and return to **Saved**.

Subject filters use the publisher’s catalog classification. For an article about databases on a general programming blog, clear the subject and search for `PostgreSQL` instead. If the week is quiet, try **Last 30 days**.

Choose [DEV.to](/rss?topic=DEV.to) to see posts from the DEV Community feed and individual DEV.to authors tracked by CSBuddy. The same shortcut is available on phones. For the last 24 hours, choose [DEV.to today](/rss?topic=DEV.to&days=1) under **Feed views**. A post from an individual author also matches its Personal Blogs subject. Selecting both shows each matching post once.

## Narrow the results

- **Personal Blogs**, **Hacker News** and **DEV.to** apply immediately. Select a shortcut again to remove it. When space runs out, **+N more** opens the full selection.
- **Clear filters** removes topics, publishers and the publication date range. Your search, reading mode and order stay in place. Use **Clear search** in the search box to remove the text.
- Find research, engineering and other topics in **Filters**. Change several criteria together and choose **Apply filters**, or press Escape to discard the draft. Selecting a subject replaces its parent. Selecting the parent again includes every subject in that group.
- **Sources** lets you search by name or domain. Use the alphabetical index to jump through the matching names. Select a publisher on an article card to focus on that source. A single-source view shows separate articles even when **Stack by source** is on.
- Choose up to 12 topics and 12 sources. A post can match any selected topic and any selected source. It must also satisfy your search and date filters. If the encoded filter is too long, remove a source and try again.
- **Feed views** includes recommended searches and your own combinations. Use a unique name of up to 48 characters. Deleting a view leaves bookmarks and read status intact.

For example, choosing Databases and another subject with one publisher still restricts the result to that publisher. If it belongs to neither subject, remove the topic filter. To start over, clear the search, reset the filters and return to **All**.

## Read at your own pace

| Control | What happens |
| --- | --- |
| Article title | Opens the publisher for an external article. A **New resource** announcement leads to a catalog entry. |
| **Details** | Shows opens, saves and shares since publication, the available excerpt, related posts and learning resources. Some publishers restrict excerpts. |
| **Display** | Choose Grid, List or Compact. **Stack by source** also changes grouping in Resources. Layout and scrolling preferences stay out of shared URLs. |
| **More feed actions** | Find publisher and community links here. On narrow screens, this also contains **Following** and **Connections** when available. |
| **Mark all as read** | In **Unread**, choose this above the results. In other modes, open **More feed actions**. Review the matching count and confirm to include posts beyond the first batch. **Undo** reverses the changes while preserving earlier reads and later visits. |
| **Load more** | Fetches another batch. Turn on **Display → Infinite scroll** to load as you approach the end. **Pause scrolling** pauses it until you resume or leave. |
| **Most Opened** | Choose **24h** or **7d** in place of sorting to rank by opens during that period. The publication date filter still applies independently. In one browser, opening Details, refreshing and following the publisher link within 30 minutes together contribute one open. Later visits can count again. Shares and saves have separate counts. |

The worker keeps up to 20 dated posts per external feed from the last 30 days. A busy feed can push a story out of the list while its detail link still works. Details and tracked redirects expire 30 days after publication. A saved article keeps its link and saved metadata in your browser. You still need the publisher for the full text.

On a detail page, use the topic above the title to open that subject in RSS. **Related concepts** searches the catalog for technologies mentioned in the article. **Learn this topic** and **Practice this topic** link to matching resources when available. **Further reading from other publishers** offers other perspectives.

Some detail pages may appear in web search during the article window. If a result has expired, return to the RSS feed or look for the original article on the publisher’s site. External search results can take time to update.

## Back up saved items

Before clearing site data or changing browsers, download a [full profile backup](#export-a-local-library). For bookmarks only, select **Saved** in [All resources](/resources) and choose **Import & export**. On a narrow screen look for **Backups** or the upload icon.

1. Choose **JSON** to download `csbuddy.json`. For a readable list of links and article summaries in your notes, choose **Markdown** instead.
2. In the destination browser, open **Import & export → Choose JSON file**. Select one CSBuddy JSON backup and check the proposed additions and duplicates.
3. Choose **Merge** to add missing items by URL, or **Cancel** to leave the list unchanged. Verify both **Saved** in Resources and the **Saved** tab in RSS before clearing the original browser.

The importer accepts version 1 files up to 5,000,000 bytes with at most 10,000 resource URLs and 5,000 saved posts. If **Merge** is disabled, check whether every item is already saved. If storage fills up, check both lists before retrying.

| Data | How to keep it |
| --- | --- |
| Resource bookmarks and saved RSS posts | Export the JSON file above. Treat it as a record of your reading interests. |
| Read history, named views, pins and layout preferences | Use the [local library export](#export-a-local-library). Full backups include read history automatically. |
| Hosted connection access | Download the separate [private recovery backup](rss-connections.md#restore-a-browser-backup) while the management key is available. |
| Private connections | Keep the recovery file and [encrypted vault export](private-connections.md#recovery-and-optional-sync). |

## Get updates elsewhere

A saved view opens a filtered list when you return. For automatic updates, choose the destination that fits your workflow.

- Subscribe to a personal RSS, Atom or JSON feed or schedule a webhook in [RSS Connections](rss-connections.md). [Private](private-connections.md) runs on your own computer.
- Configure [Discord subscriptions](discord.md) separately for each server channel, or follow the [official Telegram channel](telegram.md) for the shared stream.
- If a publisher is missing or an article looks wrong, check the [RSS quality guide](rss-quality.md) for the right report form.

## See more CSBuddy in search

In the footer on csbuddy.dev, choose a search engine. Each link opens a new tab. You control the preference there and can change it later in the same service. Your saved resources in CSBuddy stay the same.

- **Add to favorites on Google** opens [Google Favorites](https://www.google.com/preferences/favorites?q=csbuddy.dev). Sign in and select `csbuddy.dev` if it appears. If you see **No results**, Google has no matching source available to select. Check again later.
- **Brave Search** opens results for `csbuddy.dev`. Open [Rerank](https://search.brave.com/help/rerank) and give the domain a thumbs up. Brave stores this preference in a cookie in that browser.
- **Kagi** opens [Personalized Results](https://kagi.com/settings/user_ranked). Sign in, add `csbuddy.dev` and choose **Raise** to give the site more weight in your results.

## My profile

Open [Profile](/profile) in the sidebar. On mobile, choose **Open navigation** and then **Profile**. No account is required. Changes stay in this browser. Clearing site data removes them.

- Select the bookmark on a resource card or detail page to add it to **Favorites**. Bookmarks on RSS cards and article pages appear in **Saved posts**. The original saved views in Resources and RSS use the same lists.
- The RSS icon on a resource card opens recent posts, or the resource’s feed details when there are no posts in the 30-day window. You can still follow the publisher. **Open original feed** opens the publisher’s public feed in a new tab. CSBuddy uses a curated address when available or a feed that the worker discovered and successfully read. If the latest automatic check failed, the discovered link stays hidden until a successful refresh. Your follow is preserved.
- Choose **Follow** on a resource with a known RSS feed, an article or the RSS source picker. **Following** lists publishers and authors. Sort publishers by name or latest post, check the most recent successful refresh or snooze a source for seven days. A successful check can find no new posts. Open a publisher to filter RSS by source.
- **Latest posts** and **This week** apply your preferences to the loaded portion of the public feed. Choose **Load earlier posts** for more. Use **Unread only** or mark the loaded selection as read. **Saved posts** can also filter by publisher and publication date. Some publishers only permit a link.
- **Overview** contains pinned searches and named RSS views. Open **Reading activity** for recent read marks. These timestamps reflect marks, including bulk actions. Older read marks without a timestamp do not count towards a day. **Recently viewed** stores up to 50 resource pages. Pause tracking or clear it at any time.
- Choose **Organize** on a resource or post to write a note, select several collections or create one. Under **Personal links**, enter the address and optional title, choose a collection if needed and select **Save personal link**. Open **Collections** to reorder items, move or copy a selection, or search the catalog under **Add resources**. Select **Load catalog details** to look up older bookmarks that have only a saved address. A shared collection link includes public catalog identifiers and, after confirmation, post titles and addresses in its fragment. Anyone with that link can see them. Personal links and notes stay out of shared links. Review external domains before opening a shared post. You can also download Markdown. The file includes link titles and addresses, including personal ones, and omits private notes.
- **Settings** controls layouts and scrolling, lists keyboard shortcuts and reports offline readiness. Reading preferences apply to Following. Use Content controls to mute phrases or restore hidden items.
- After offline access is ready, open **/profile** in the same browser without a connection. Search saved titles, available descriptions, collections, personal links and notes. This view is read-only. Opening original sites needs a connection.

## Export a local library

Under **Profile → Import & export**, choose **Export library** for a timestamped JSON v4 file. It contains your current favorites and available resource snapshots, saved posts, full read history, pins, RSS views, publisher and author follows, hidden items, muted publishers, authors, domains and phrases, collections, language and subject preferences, duplicate filtering, layouts, scrolling and stacking. It also includes notes, personal links, comparisons, snoozes, recent resources, reading timestamps and collection order. Downloads omit reader-only excerpts. Keep this file private. It is unencrypted. Connection credentials use [separate recovery files](rss-connections.md).

**Local versions** keeps the five most recent copies in this browser. **Save version** takes a manual snapshot. A full export saves a copy and each confirmed import saves the previous state before writing. You can restore, download or delete individual versions. CSBuddy checks each complete version before downloading or restoring it. Deleting site data removes local versions. Keep an external file for recovery. Each download contains one version.

Choose a file up to 20 MB and review the preview before confirming. A full restore replaces the library. A SHA-256 checksum detects changes to v3 and v4 backups. It cannot verify who created the file. Older full backups reset fields they did not contain to defaults. A v2 file without history keeps the current read list. A v1 file merges bookmarks by URL. **Bookmarks only** and the Resources dialog still support JSON v1 (5 MB) and Markdown export.

If current records cannot be read, choose a complete v3 or v4 file or a valid local version. Review **Download damaged records** for a raw copy. Keep it private. This file is for manual repair. **Confirm recovery** saves a local recovery copy and replaces the three stores. Cancelling leaves them alone. If local storage changes during the preview, choose the file again.

CSBuddy applies reviewed [catalog moves](../data/resource-moves.json) when opening a library or importing a backup. Favorites, resource notes and collections follow the new address. Separate notes at both addresses remain visible under **Personal notes**. Personal links and article URLs keep their original addresses.

### Export followed publishers as OPML

Open [Interconnects AI](/resource/www.interconnects.ai) from the [AI reading path](/resources/articles-research/personal-blogs/ai). Check **Open original feed** in the RSS section and choose **Follow** on the resource. In **Profile → Import & export**, select **Export OPML**. The button shows how many followed publishers can be exported. Import the downloaded `csbuddy.opml` into your RSS reader.

OPML exports followed publishers with an **Open original feed** link, including automatically discovered feeds. Byline rules are local. Imported subscriptions merge by feed or website URL. When pages share a feed, CSBuddy uses the matching website URL to restore the original follow. The browser skips unknown feeds without fetching them. No automatic synchronization runs.

## Report a problem

Use the [search form](https://github.com/sametcn99/computer-science-resources/issues/new?template=search.yml) for search results, the [profile form](https://github.com/sametcn99/computer-science-resources/issues/new?template=profile.yml) for saved items and preferences, or the [backup form](https://github.com/sametcn99/computer-science-resources/issues/new?template=backup.yml) for transfers and recovery. Keep site data intact. Use fictional names and counts. Omit private URLs, collection fragments, backups, OPML files and storage dumps.
