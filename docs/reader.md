# Find resources and follow new articles

Use [Resources](/resources) to find a course, exercise or blog. Open the [RSS reader](/rss) to see what publishers have posted recently. You can save both kinds of links in this browser and [move them together](#back-up-saved-items).

## Follow a subject

1. Open [Personal Blogs](/resources/articles-research/personal-blogs) and choose **Databases**. Open a resource to see its summary, related resources and any recent posts. **Visit website** takes you to the original site.
2. For a broader reading list, open [database posts from the last seven days](/rss?topic=Personal%20Blogs%20%2F%20Databases&days=7). To build this view yourself, start from **All** in RSS, open **Filters**, choose **Personal Blogs → Databases** and **Last 7 days**, then **Apply filters**.
3. Open **Views**, enter `Database reading` under **Save current view** and choose **Save view**. Select the name next time to run the same filters against the latest posts. The seven-day window moves with you.
4. To see only posts you have yet to open, switch to **Unread**. To keep a particular post, use its bookmark and return to **Saved**.

Subject filters use the publisher’s catalog classification. For an article about databases on a general programming blog, clear the subject and search for `PostgreSQL` instead. If the week is quiet, try **Last 30 days**.

## Narrow the results

- **Topics** above the results apply immediately. In **Filters** you can change several criteria before applying them. Selecting a subject replaces its parent. Selecting the parent again includes every subject in that group.
- **Sources** lets you search by name or domain. Use the alphabetical index to jump through the matching names. Select a publisher on an article card to focus on that source. A single-source view shows separate articles even when **Stack by source** is on.
- Choose up to 12 topics and 12 sources. A post can match any selected topic and any selected source. It must also satisfy your search and date filters. If the encoded filter is too long, remove a source and try again.
- **Views** includes recommended searches and your own combinations. Use a unique name of up to 48 characters. Deleting a view leaves bookmarks and read status intact.

For example, choosing Databases and another subject with one publisher still restricts the result to that publisher. If it belongs to neither subject, remove the topic filter. To start over, clear the search, reset the filters and return to **All**.

## Read at your own pace

| Control | What happens |
| --- | --- |
| Article title | Opens the publisher for an external article. A **New resource** announcement leads to a catalog entry. |
| **Details** | Opens a CSBuddy page with the available excerpt, related posts and learning resources. Some publishers restrict excerpts. |
| **Mark all as read** | Applies to the matching set, including posts beyond the first batch. **Undo** reverses the changes while preserving earlier reads and later visits. |
| **Load more** | Fetches another batch. Turn on **Infinite scroll** to load as you approach the end. **Stop after this batch** pauses it until you resume or leave. |
| **Most Read** | Ranks articles by recorded opens over 24 hours or seven days. Opening Details and then following its tracked publisher link contributes two opens. Shares and saves have separate counts. |

The worker keeps up to 20 dated posts per external feed from the last 30 days. A busy feed can push a story out of the list while its detail link still works. Details and tracked redirects expire 30 days after publication. A saved article keeps its link and saved metadata in your browser. You still need the publisher for the full text.

## Back up saved items

Before clearing site data or changing browsers, open [All resources](/resources) and choose **Import & export**. On a narrow screen look for **Backups** or the upload icon.

1. Choose **JSON** to download `csbuddy.json`. For a readable list of links and article summaries in your notes, choose **Markdown** instead.
2. In the destination browser, open **Import & export → Choose JSON file**. Select one CSBuddy JSON backup and check the proposed additions and duplicates.
3. Choose **Merge** to add missing items by URL, or **Cancel** to leave the list unchanged. Verify both **Saved** in Resources and the **Saved** tab in RSS before clearing the original browser.

The importer accepts version 1 files up to 5,000,000 bytes with at most 10,000 resource URLs and 5,000 saved posts. If **Merge** is disabled, check whether every item is already saved. If storage fills up, check both lists before retrying.

| Data | How to keep it |
| --- | --- |
| Resource bookmarks and saved RSS posts | Export the JSON file above. Treat it as a record of your reading interests. |
| Read history, named views, pins and layout preferences | These stay in this browser. Keep a copy of useful public filter URLs if you plan to switch devices. |
| Hosted connection access | Download the separate [private recovery backup](rss-connections.md#restore-a-browser-backup) while the management key is available. |
| Private connections | Keep the recovery file and [encrypted vault export](private-connections.md#recovery-and-optional-sync). |

## Get updates elsewhere

A saved view opens a filtered list when you return. For automatic updates, choose the destination that fits your workflow.

- Subscribe to a personal RSS, Atom or JSON feed or schedule a webhook in [RSS Connections](rss-connections.md). [Private](private-connections.md) runs on your own computer.
- Configure [Discord subscriptions](discord.md) separately for each server channel, or follow the [official Telegram channel](telegram.md) for the shared stream.
- If a publisher is missing or an article looks wrong, check the [RSS quality guide](rss-quality.md) for the right report form.
