# Find resources and follow new articles

Use [Resources](/resources) to find a course, exercise or blog. Open the [RSS reader](/rss) to see what publishers have posted recently. You can save both kinds of links in this browser and [move them together](#back-up-saved-items).

## Narrow a search

Try [SQL practice without signup](/resources?q=SQL+practice+without+signup). **More filters** lets you choose a level, format, environment, account requirement or other available attributes. Remove a chip to widen the search. Specific filters omit unknowns. Labels come from catalog annotations and text matches. Check the source for current terms. In **Learning details and access**, review the available information, compare up to four resources or report a broken link. The report opens a draft on GitHub for you to review.

Start with [free SQL exercises](/resources/interactive/sql-practice/free) for a guided sequence. On the first page of a price filter, look below the results to compare other available prices and resource counts.

## Search across everything

Open **Search & commands** with `Ctrl+K`, `⌘K` or the command button beside the search field. It opens in the current scope. Choose **All** for an online search of resources and current articles plus local library matches. Press **Enter** to submit. Each group has its own **More** button. A saved item that also appears in public results has one row with a **Saved** label. Its private note can appear separately.

In **All**, type `json`, `epoch` or `merge pdf` to see up to three matching tools before submitting. Select a match or choose **Show all** to keep your query and switch to **Tools**. That tab searches names, IDs, descriptions, categories and keywords on your device. Use the arrow keys to select a tool and Enter to open it. **More tools** expands the list. In **All**, Enter in the search field still submits public terms to the resource and article indexes. Queries with discovery filters skip the tool group.

Choose **Library** before typing sensitive text. It searches saved and queued article links, favorites, personal links, collections and notes on your device. Queue entries alone do not match `is:saved`. Switching back to an online scope clears a private draft. An older saved article still opens its original site after the public detail has expired. Favorites outside the last 150 snapshots may only have a URL available offline.

| Try this query | What it finds |
| --- | --- |
| `postgresql indexing type:benchmark` | PostgreSQL indexing articles with a benchmark headline or tag |
| `redis distributed locks -site:dev.to` | Results containing the three words outside DEV.to and its subdomains |
| `go memory leak type:postmortem` | Incident reports about memory leaks matching Go or Golang |
| `docker networking source:personal-blog` | Docker networking material from the Personal Blogs category, including hosted blogs |
| `"transactional outbox" language:typescript` | The consecutive phrase in one field with TypeScript evidence |
| `author:"Julia Evans" after:2026-12-01 before:2026-12-15` | Credited articles from December 1 through 14 UTC within the available window |
| `tech:postgresql is:following is:unread` | Unread PostgreSQL articles from followed publishers or bylines after content controls |
| `site:jvns.ca is:independent` | Results hosted on a reviewed independent personal site |
| `is:saved "connection pool"` | Saved resources or posts with that phrase on this device |

Combine words and different fields to narrow the search. Repeat a positive field for alternatives, such as `tech:docker tech:k8s`. Excluded domains win. A hostname includes its subdomains. Dates apply to published articles. The lower bound includes midnight UTC and the upper bound excludes it. Repeating a date filter with a different value produces an error. Article type, writing credit, read marks and follows apply to articles only.

Use straight quotes for a phrase or to search for literal text such as `"type:benchmark"`. Quotes disable prefix matching and aliases. Use up to 200 characters and 32 terms. Technology and type labels are estimates. `language:` selects a programming language, including `C++` and `C#`. The reading language in Profile is separate. Use `tech:go` to narrow ambiguous mentions of Go. **Search syntax and limits** lists supported tags. Independent sites have partial coverage. Unknown values stay out of filtered results.

Type `>` or choose **Actions**, then use the arrow keys and Enter. Focus an article before opening the panel for actions such as **Queue this article**. Escape returns focus to the previous control. Existing search fields, pins, saved RSS views and Connections use their original keyword filters. Advanced operators apply inside the panel. Set delivery criteria with the Connections controls.

## Start a reading session

Open [Start](/start) and choose **Copy start URL** under **Use this page as your homepage**. Set that URL in the browser’s homepage or startup settings. Your browser keeps its normal new-tab behavior unless you install the [optional extension](#open-start-in-a-new-tab). Start needs a connection on first load.

- **Reading today** starts with up to three queued items, then unread articles from followed sources. With no follows, it offers recent posts. **Worth discovering** rotates daily using your device’s date. It includes blogs, practice resources and unread papers when a scholarly source links directly to one. Otherwise it suggests a research collection.
- Open an activity counter to inspect its list. A `+` means only part of the feed or catalog has been checked. Load more batches in that list. Saved items include favorites and bookmarked posts. The unread count applies to retained articles after content controls.
- **Published since** compares the previous visible reading activity with the start of this visit. A new visit starts after 30 minutes of inactivity. Reloading or opening another tab keeps that interval. The previous instant is excluded and the start is included. Articles use publication time and resources use their addition time. A late feed entry with an older date can fall outside the interval. Resource announcements only count as resources. Opening a list leaves all read marks alone.
- **Hide personal items** replaces the rails with public suggestions and hides personal counters on this device. It is a display preference. Anyone using the same browser can still open Profile. In **Settings**, reset or disable visit times. Restricted browser storage may limit changes to the current page.

## Personalize Start

Choose **Focus** to temporarily hide the dashboard cards and keep search and your shortcuts in view. Select **Exit focus** or press Escape to bring them back. Escape closes an open search or settings panel first. Focus mode ends when you reload.

In **Customize → Layout → Background**, choose **Glow**, **Dusk** or **Plain**, then select **Apply layout** to save your choice on this device. The sky stays in place as you enter or leave Focus. Use **Pause sky animation** in the corner of Glow or Dusk to stop the motion for this visit. **Play sky animation** resumes it. Plain is always still. Start follows your device’s reduced motion setting for both the sky and the clock transition.

On [Start](/start), choose **Customize** or the sliders icon. Try a layout before applying it. **Balanced** combines reading, discovery and learning. **Minimal** keeps quick links. **Developer** includes tools. **Student** adds a challenge and quiz. **Researcher** emphasizes papers and publishers. **Reader** includes a weekly summary.

1. In **Layout**, select widgets, drag handles or use the adjacent move buttons. You can adjust spacing, clock, date and greeting. Apply the layout or press Escape to discard the layout draft. Use **Undo** after applying. Resetting the layout preserves shortcuts, interests, history settings and the library.
2. Use **Choose interests** or open **Interests**. Pick subjects, clear your selection or skip. Matching articles and suggestions get priority after your queue. Follows and bookmarks stay as you set them.
3. Use the plus button beside your shortcuts to add a name and a complete HTTP or HTTPS address, including a local development host. The editor accepts up to 50 distinct destinations. Edit, reorder, remove or undo there. Preview a shortcut pack before adding the missing links. **Pin to Start** also appears on resource pages.
4. In **Reading today**, switch between recommendations, **Continue**, **Queue** and **Saved**. Open a publisher to filter its unread items. Publisher logos use the same icons as RSS, with an initial when no logo is available. Follow or unfollow from the same list. **Recently added** uses catalog dates. Filter the loaded resources by topic and use the arrows to page through them.
5. **Activity** has independent switches for recently opened links and topics, submitted searches and reading insights. Each starts off. Continue keeps up to 30 entries in total. Forget one with its remove button or clear a category in Activity. Pausing hides that history and stops new entries. Your browser’s own history is separate.
6. Enable **Your week** in Layout to see seven local calendar days of reading, saves, explicit queue completions, explored topics and frequently opened publishers. Set a weekly reading goal in Activity. The browser keeps up to 28 days of deduplicated activity. On Start, opening an article records a visit only when history is on. Use the checkmarks in Reading today to mark it read. In the RSS reader, opening can still mark it read. Only finishing it in your queue counts as completion.

**Hide personal items** also hides personal search results, custom destinations, interests, progress, pins and activity on Start. It pauses Start history and insights. Use **Show personal items** to customize again. This switch does not lock your profile or erase saved data.

### Study and discover

Open **Topic of the day** for an introduction, worked examples where available, a deeper resource and practice. Try the interactive database index, consistent hashing ring and virtual memory examples. Save a topic, pick another or browse all topics. A manual choice lasts for the open page. The daily rotation follows the device’s local date. The research spotlight links to original publications and lets you save a paper for later.

Challenges rotate through algorithms, SQL, data structures, system design, debugging, Linux and networking, then fundamentals from Monday to Sunday. Reveal a hint, skip or mark one solved. Revisit past attempts and undo your choice. Quizzes explain the answer after submission. Retrying keeps the first answer for that question and date. Progress stays on the device.

**Trending in tech** counts distinct sites in retained CSBuddy feed headlines over 24 hours or seven days. Open a topic for one example per site. Stories and canonical links are deduplicated. At least three sites must qualify. Changes compare with the preceding window when the retained data reaches far enough back and at least three sites qualified then. Missing arrows mean there is insufficient evidence. Counts reflect this feed sample. They cannot establish readership or general popularity.

### Use developer tools

Below each editor, **Related tools** shows eight other tools in the same category. Each card describes what the tool does. Select a card to open it.

Missing a tool? Choose [Suggest a tool](https://github.com/sametcn99/computer-science-resources/issues/new?template=tool.yml) below the search box, in empty search results, beside **Related tools** or in the Start toolbox widget. The GitHub form opens in a new tab. It can prefill a public category and the current tool’s public link. Your search, files and editor contents stay in the browser. Give a small fictional example and the result you expect. GitHub issues are public.

Open [Developer Toolbox](/tools) under **Project** in the footer. Choose a category in the left sidebar or press `/` to search. Choose **WebAssembly** to see tools that use a Wasm engine, then narrow the results by name or task. On narrow screens, swipe through the categories below the search box. Choose **Featured** or **A–Z**, switch between cards and a list, and press Enter in the search field to open the first match. Clear the query with Escape. Pin frequently used tools and enable **Developer toolbox** under **Customize → Layout** on Start. The global command palette finds tools as you type in **All** and **Tools**. Direct commands such as `>epoch`, `>json` and `>qr` also work.

1. Choose **Use example**, type your own input or open a local UTF-8 text file with the folder button. Text files can be up to 1 MB. Inputs together can contain up to 250,000 UTF-16 units.
2. Choose a mode where available. Run the tool with its action button, `Ctrl+Enter` or `⌘+Enter`. Standard tools stop after two seconds, with up to 30 seconds for image processing. Advanced tools allow up to two minutes including the initial engine download. The jq and JSON query, schema and binary conversion engines have a ten-second limit. Try a smaller sample if it times out.
3. Copy or download the output. The left arrow moves text output back into the first input and reverses the mode on supported converters. Text downloads use the matching file extension when the format is known. [Calendar events](/tools/calendar-ics) use `.ics` and [contacts](/tools/vcard) use `.vcf`. The [QR generator](/tools/qr) saves a GIF or an SVG and can copy a data URL. Choose the module size and quiet zone. SVG also supports ink and paper colors.
4. Choose **Clear** or leave the page to discard the input and output. Downloads and clipboard copies remain on your device. The offline Start page has a searchable list of the same tools after you install the kit.

CSBuddy counts the first successful result per online tool page to learn which tools are useful. Repeated runs on the same page count once. Disable **Share anonymous tool usage** in [Profile settings](/profile#settings) to opt out. The counter excludes your input, output, filenames and settings. Offline Start sends no usage events.

### Adjust a tool and reuse its settings

Use the panel under the input to inspect or adjust the current tool. Try the source tree in [JSON](/tools/json) to select repeated keys, the table in [CSV](/tools/csv) to review inferred types or the unit results in [Temperature](/tools/temperature) to choose a new input unit. **Live preview** runs small inputs locally on supported tools. Compare another mode without changing your input. Choose **Undo edit** to reverse a panel change where available.

After running a tool, use **Find & export** to search the result or save a report. Supported tools also offer **Compare & download modes**. Select up to six modes and choose which results to keep. A ZIP can include up to 200 files and 32 MB. The table preview shows at most 500 rows. Use the full download when you need the complete result.

For [Cron preview](/tools/cron), select a time zone and an optional UTC start. The calendar distinguishes repeated local times by their UTC offsets and skips nonexistent times. The [JSON model generators](/tools/json-python) have language-specific controls. The [JSON record sorter](/tools/json-order) accepts one field per line in priority order.

For [Merge PDFs](/tools/pdf-merge), select multiple documents, arrange them with the up and down controls and enter a separate page order such as `3,1-2` for each. The optional thumbnail preview uses the PDF rendering engine. For [Image compression](/tools/image-compress), enter a maximum size in decimal kB or leave it empty for manual quality. Try **Compare selected formats** to see measured sizes. Transparent images lose transparency when saved as JPEG.

The browser remembers selected settings per tool. Choose **Presets & projects** to reuse settings by name, or choose **Project** to keep a named copy of the current inputs. A project can contain editor text, file names, sizes and options. Source files are excluded by default. Select **Include source files** to embed them. When reopening a project without its files, supply the original files before running. File matching checks names and sizes, so verify their content yourself.

**Export project** saves an unencrypted `.csbuddy` file. Import it in the same tool. **Delete** removes one saved item and **Reset preferences** forgets the last settings. Clearing the editor leaves saved items intact. Some sensitive tools offer only presets. Keep passwords, tokens and private keys out of projects, inputs, names and shared downloads.

**Diagrams**. [Render Mermaid](/tools/mermaid) from a pasted diagram, fenced Mermaid block or local `.mmd` file. Choose a theme and export SVG, PNG or source. Turn off **Live preview** for manual rendering. Use up to 32,000 characters and 350 edges. Omit configuration blocks, links and external resources. All three Mermaid tools share one optional offline engine.

[Build a Mermaid iframe](/tools/mermaid-iframe) with an accessible title, dimensions and background. The default portable snapshot includes the diagram in a script-free HTML frame. **Mermaid Viewer** generates an interactive embed with pan, zoom and pinch controls. The preview always stays local. Loading the exported Viewer URL or iframe sends the compressed, recoverable source to `mermaid.sametcc.me`. Use that option only for public diagrams.

[Present a Mermaid diagram](/tools/mermaid-presentation) from a file, pasted source or an example. Choose **Start presentation** for a full-window view. Drag to pan and pinch or scroll to zoom. Use the arrow keys to move, **+** and **−** to zoom, **0** to fit and **F** for browser fullscreen when available. **Esc** or the back arrow returns to the editor. In browser fullscreen, the first **Esc** may leave fullscreen.

Choose **Open in presentation mode** above the iframe preview to present the same diagram locally. Exported HTML includes a presentation control by default. A portable snapshot expands in the current page using a browser popover. A hosted embed opens Mermaid Viewer’s presentation route in a new tab. Uncheck **Include presentation button in exported HTML** for a bare iframe.

**Favicon generator**. [Design a favicon](/tools/favicon-pack) from a quick design, initials, up to three characters or emoji, a symbol or a local image. PNG, JPEG and WebP use the usual image limits. Simple SVG uploads up to 256 kB are flattened to pixels. Text and symbols remain scalable in SVG output. System fonts and emoji can look different across devices.

1. Adjust the colors, padding and corners. Compare the small tab previews against light and dark backgrounds. The dotted circle shows the safe area for maskable icons. Apple and Android icons keep an opaque background.
2. Choose **Output files**. Start from **Recommended**, **Browser**, **Apple** or **PWA**, then check the individual files to include. **None** clears the selection. Add up to eight extra PNG sizes between 8 and 1024 px separated by commas. The ICO includes its own 16, 32 and 48 px frames.
3. Under **Paths, theme and manifest settings**, set the public icon folder, such as `/blog/icons/`. The app start URL is independent, such as `/blog/`. Choose **Generate ZIP** and download the archive or any single file.
4. Serve the selected icons and manifest together in the chosen folder. Copy **HTML** into the document head or merge the **Next.js** exports into an App Router root layout and put the assets under `public`. Check for existing icon links and file-based metadata. The snippets update when the selection changes.

[Query CSV or Parquet](/tools/file-sql) with tables named `t1`, `t2` and so on in selection order. [Export results](/tools/query-export) as CSV, JSON or Parquet. [Explore a syntax tree](/tools/syntax-tree) by selecting a node to highlight its source. [Play a graph traversal](/tools/traversal) or [try PostgreSQL](/tools/postgres) on temporary examples. Each run starts fresh. Use **Stop** to cancel a job.

[Filter JSON with jq](/tools/jq), [select values with JSONPath](/tools/json-path), [validate against a schema](/tools/json-validate) or [pivot a CSV](/tools/csv-pivot). Check generated types such as [Go structs](/tools/json-go) against your actual schema. A sample can miss nullable fields, optional properties and larger numeric values. [Convert cURL to fetch](/tools/curl-fetch) to prepare a request locally. Review the generated code and remove private headers before sharing it.

[Merge PDF files](/tools/pdf-merge) in selection order or [extract pages](/tools/pdf-extract) by entering ranges such as `1-3,5`. Use unencrypted documents of up to 200 pages for editing. [Search PDF text](/tools/pdf-search) or [render page images](/tools/pdf-jpeg) in batches of up to 12 pages. Multi-file tools accept up to eight files within the displayed total size limit. Keep the originals and check the output, especially for documents with forms or signatures.

Choose **Licenses** on an advanced tool or **Licenses and notices** in the site footer. On the [notices page](/notices), select **Tool engines** to narrow the list. Search by package name or version, or filter by license. Open a component to read its original files. Expand **License texts** to browse the standard terms and font notices.

The first run downloads the selected engine from CSBuddy. For offline use, choose **Save engine offline** and wait for **Remove offline engine** to appear. The browser checks every file and retries an interrupted download once. On [Start](/start), enable **Customize → Transfer → Enable offline Start**. Reopen `/start` when disconnected and search **Local tools**. After an update, reload any open tool tabs and save changed engines again. If storage is full, free space before retrying. **Remove offline files** removes the cached engines too. File limits appear beside the file picker. OCR results can contain errors. Video exports are silent. Use short clips for [video processing](/tools/video-size) and select up to 30 seconds for [audio conversion](/tools/audio-convert).

**Images and files**. [Resize a picture](/tools/image-resize), [convert its format](/tools/image-convert) or [extract a palette](/tools/image-colors). Choose **Open file** for a local PNG, JPEG or WebP, or **Use example** for a generated landscape. Use a browser with worker canvas support. Images are limited to 8 MB, 12 megapixels and 8,192 pixels per side. Image exports re-encode one frame without the original metadata. Choose **Save file** to keep the result.

Try [JPEG XL](/tools/jxl), [SVG rasterization](/tools/svg-png), [metadata inspection](/tools/image-exif), [checksum comparison](/tools/hash-verify) or [Brotli compression](/tools/brotli) with the corresponding optional engine.

[Inspect a file](/tools/file-inspect), [calculate its checksum](/tools/file-hash) or [compress it with gzip](/tools/file-compress). These operations accept files up to 8 MB. Base64 export accepts 740 kB and hex dumps accept 160 kB. [Restore Base64](/tools/file-recover) saves a binary file. Keep the original and check its type before opening a download.

Try [JavaScript formatting](/tools/javascript), [JSON repair](/tools/json-repair), [CSV joins](/tools/csv-join), [XML inspection](/tools/xml-stats), [binary search](/tools/binary-search), [meeting planning](/tools/world-clock), [CSV ↔ JSON](/tools/csv), [YAML ↔ TOML](/tools/yaml-toml), [SQL formatting](/tools/sql), [Unicode normalization](/tools/normalize), [time zones](/tools/zone), [palette generation](/tools/palette) and [data sizes](/tools/bytes). Structured conversions can normalize whitespace, comments, dates and numeric representation. Preserve the original file. Use the JSON formatter to preserve duplicate keys and exact numeric literals.

Unsaved inputs stay in this tab and its local workers. Avoid entering live credentials. A JWT preview does not verify a signature. Treat generated markup and spreadsheet cells as untrusted text. Check them before opening in another application.

### Transfer settings and work offline

Choose **Customize → Transfer**. The Start JSON file defaults to layout only. Select shortcuts, interests, pinned tools or learning progress if needed. Protect exported URLs and private hostnames. Imports show a preview. Merge keeps existing duplicates, and replace changes only selected sections. An included layout replaces the layout in either mode. This file excludes raw activity, searches, privacy choices, tool contents and your [library backup](#back-up-saved-items).

On a connected device, select **Enable offline Start**. Wait for the ready message before disconnecting. Reopen `/start` for original lessons, local tools and saved link references. Destination sites, publisher pages, live RSS and trends require connectivity. **Reconnect to Start** loads the full page. **Remove offline files** removes the Start cache and registration while preserving settings and the separate offline library. Private windows, quota limits or disabled website storage can prevent installation or persistence. Reconnect and retry after checking site permissions.

### Open Start in a new tab

Under **Use this page as your homepage**, download the optional ZIP and extract it. The built-in landing page offers **Open Start**. If you choose automatic opening, new tabs navigate to `https://csbuddy.dev/start` when online. This uses the existing site profile. The extension stores only your automatic-opening preference and loads no remote scripts into its own page.

- In Chromium, open `chrome://extensions`, turn on Developer mode and select **Load unpacked**. Choose the extracted folder. See [Chrome’s unpacked extension instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world).
- In Firefox, open `about:debugging`, choose **This Firefox**, select **Load Temporary Add-on** and open `manifest.json`. The temporary installation ends on restart. See [Firefox’s temporary installation guide](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/).
- Use extension options to change automatic opening. Disable or remove CSBuddy Start in the browser’s extensions manager to restore the previous new-tab behavior. A managed browser may restrict local extensions. The ordinary homepage URL works independently.

## Build a reading queue

Choose **Queue next** or **Queue last** on an article. Repeat the action to move an existing entry. Open [Profile → Queue](/profile#queue) to drag an item or move it with the arrow buttons. **Open next article** records a read and leaves the entry in place. **Done** and **Remove** take it out. Use **Undo** to restore its position. Bookmarks stay independent. The queue stores up to 5,000 links with publisher and timing metadata. It contains no excerpts.

Press `Alt+J` outside an editor or choose **Discover a random article** from Actions or More feed actions. The picker tries the current RSS view or the current feed from Start. It chooses a publisher and then an eligible article in the first available batch. It skips announcements, read, queued, hidden, snoozed, muted and recently suggested links. **Another** changes the preview. Only opening a link marks it read. Change the shortcut or switch it off in [Settings](/profile#settings).

## Compare publishers and copies

In RSS **Display**, enable **Group duplicate stories** for All or Unread. This turns off **Stack by source**. Matching copies share an original link or a distinctive title, byline and opening text. **Also published by** explains the match and shows each eligible copy. Each copy keeps its own actions. Filters and hiding apply before grouping. The count shows visible groups and the posts they contain. Saved, Most Opened and external deliveries stay separate.

Open **Publisher activity** on a resource with a feed or in a single-publisher RSS view. Select a date or use the list to see that UTC day’s articles before personal filters or grouping. Today is partial. The last 30 UTC dates can exclude part of the preceding date in the rolling 30-day window. Each feed contributes up to 20 dated posts. An empty day means CSBuddy retained no posts for it. A cap, failed refresh or missing feed can leave gaps.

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

Under **Profile → Import & export**, choose **Export library** for a timestamped JSON v5 file. It contains your current favorites and available resource snapshots, saved posts, ordered queue, full read history, pins, RSS views, publisher and author follows, hidden items, muted publishers, authors, domains and phrases, collections, language and subject preferences, duplicate filtering, layouts, scrolling and stacking. It also includes notes, personal links, comparisons, snoozes, recent resources, reading timestamps and collection order. Downloads omit reader-only excerpts. Keep this file private. It is unencrypted. Connection credentials use [separate recovery files](rss-connections.md).

**Local versions** keeps the five most recent copies in this browser. **Save version** takes a manual snapshot. A full export saves a copy and each confirmed import saves the previous state before writing. You can restore, download or delete individual versions. CSBuddy checks each complete version before downloading or restoring it. Deleting site data removes local versions. Keep an external file for recovery. Each download contains one version.

Choose a file up to 20 MB and review the preview before confirming. A full restore replaces the library. A SHA-256 checksum detects changes to v3, v4 and v5 backups. It cannot verify who created the file. Older files preserve your current queue when the library is readable. A recovery without access to the current library starts with an empty queue for v3 or v4. Visit times, shared-screen settings, random suggestions, device shortcuts and optional action counting stay outside the file. A v2 file without history keeps the current read list. A v1 file merges bookmarks by URL. **Bookmarks only** and the Resources dialog still support JSON v1 (5 MB) and Markdown export.

If current records cannot be read, choose a complete v3, v4 or v5 file or a valid local version. Review **Download damaged records** for a raw copy. Keep it private. This file is for manual repair. **Confirm recovery** saves a local recovery copy and replaces the three stores. Cancelling leaves them alone. If local storage changes during the preview, choose the file again.

CSBuddy applies reviewed [catalog moves](../data/resource-moves.json) when opening a library or importing a backup. Favorites, resource notes and collections follow the new address. Separate notes at both addresses remain visible under **Personal notes**. Personal links and article URLs keep their original addresses.

### Export followed publishers as OPML

Open [Interconnects AI](/resource/www.interconnects.ai) from the [AI reading path](/resources/articles-research/personal-blogs/ai). Check **Open original feed** in the RSS section and choose **Follow** on the resource. In **Profile → Import & export**, select **Export OPML**. The button shows how many followed publishers can be exported. Import the downloaded `csbuddy.opml` into your RSS reader.

OPML exports followed publishers with an **Open original feed** link, including automatically discovered feeds. Byline rules are local. Imported subscriptions merge by feed or website URL. When pages share a feed, CSBuddy uses the matching website URL to restore the original follow. The browser skips unknown feeds without fetching them. No automatic synchronization runs.

## Report a problem

Use the [search form](https://github.com/sametcn99/computer-science-resources/issues/new?template=search.yml) for search results, the [profile form](https://github.com/sametcn99/computer-science-resources/issues/new?template=profile.yml) for saved items and preferences, or the [backup form](https://github.com/sametcn99/computer-science-resources/issues/new?template=backup.yml) for transfers and recovery. Keep site data intact. Use fictional names and counts. Omit private URLs, collection fragments, backups, OPML files and storage dumps.
