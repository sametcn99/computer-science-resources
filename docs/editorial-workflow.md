# Editorial workflow for resources and RSS

Use this guide to take a suggestion from the first report to a verified change in the [resource archive](https://csbuddy.dev/resources) or the [RSS reader](https://csbuddy.dev/rss). It follows a fictional SQL lab collection through submission, review, a URL move and an unrelated feed problem. All `example.org` addresses and dates in the examples are illustrative.

**Start with what the reader wants to change.** The catalog describes a learning activity. RSS selects individual publications. A useful lab can stay in the catalog even when its publisher has no suitable feed. A good feed can also have a misleading label or one unwanted section.

| Your task | Start here |
| --- | --- |
| Report a problem without editing JSON | [Choose the right form](#choose-the-right-form) |
| Evaluate a course, lab, video or publication | [Review the material](#review-the-material) |
| Write a listing, organize topics or import a batch | [Edit the catalog](#edit-the-catalog) |
| Fix, move, pause or restore a resource | [Maintain existing resources](#maintain-existing-resources) |
| Understand announcements and feed discovery | [Follow a resource into RSS](#follow-a-resource-into-rss) |
| Investigate missing, unwanted or incorrect posts | [Diagnose an RSS report](#diagnose-an-rss-report) |
| Decide which JSON rule to edit | [Choose an RSS rule](#choose-an-rss-rule) |
| Test a change and hand it to a reviewer | [Verify and review](#verify-and-review) |
| Check deployment, recover from mistakes or close the report | [Publish and follow up](#publish-and-follow-up) |

## Choose the right form

Search the [archive](https://csbuddy.dev/), [issues](https://github.com/sametcn99/computer-science-resources/issues) and [open pull requests](https://github.com/sametcn99/computer-science-resources/pulls) first. Add evidence to an existing report when it covers the same problem. Use separate issues for changes that can be reviewed or reversed independently. Link related reports.

| What the reader sees | Form and useful evidence |
| --- | --- |
| Favorites, collections, notes, Following, settings or offline reading | [Report a profile problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=profile.yml) |
| Import, export, local versions or unreadable library data | [Report a backup or recovery problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=backup.yml) |
| Missing results, unexpected ranking or active filters | [Report a search problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=search.yml) |
| A learning collection is missing | [Suggest a learning collection](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource.yml). Give the English collection URL, two independently useful examples and their distinct learning goals, format, price, access, publisher affiliation and submission method including AI assistance. |
| A listing has an old URL, price, account rule, search attribute, access check, description, topic, icon or preview | [Correct a resource](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml). Include the CSBuddy page, the incorrect fact and a public reference for the correction. |
| A listing is redundant, retired or out of scope | [Request removal](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource-removal.yml). Specify the affected topics or the whole archive and identify any listing to preserve. |
| A source is silent or its recent posts are missing | [Missing or stale feed](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss.yml). Include the last visible post, a missing example and the time you checked with timezone. |
| The wrong feed, publisher or topic appears, or the feed should be disabled or restored | [RSS & Atom source or publisher](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-source.yml). Distinguish the readable page from any known current and proposed feed URLs. |
| Unrelated posts get through or useful ones disappear | [RSS & Atom content filtering](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-content.yml). Identify the pattern and a useful article that should remain. |
| One article has duplicates, a wrong date, title, summary, tag or link | [RSS & Atom article details](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-metadata.yml). Identify both versions where applicable and show the publisher’s original. |

For a reproducible problem with the interface, search or delivery, use the [site bug form](https://github.com/sametcn99/computer-science-resources/issues/new?template=bug.yml). See the [contribution directory](../CONTRIBUTING.md#choose-a-contribution) for accessibility, performance, documentation and feature requests.

**Keep sensitive reports private.** For a dangerous redirect, compromised listing or vulnerability, use [private reporting](https://github.com/sametcn99/computer-science-resources/security/advisories/new) and follow the [security policy](../SECURITY.md). Leave dangerous destinations, signed URLs, cookies, recovery links, personal feeds, webhook URLs and identifying screenshots out of public issues and fixtures.

### Issue labels and review fields

Separate public evidence from personal state. Reproduce a public search with fictional inputs and clear RSS filters before treating missing items in Following as a feed failure. Keep backups, local data and private URLs out of issues. Run `bun run check:forms` after changing a form or its links.

The [issue forms](../.github/ISSUE_TEMPLATE/) specify the initial GitHub type and labels. Use `catalog` with one of `resource: suggestion`, `resource: correction` or `resource: removal`. Use `rss` with `rss: freshness`, `rss: source`, `rss: content` or `rss: metadata`. For a general report, use the selected area to refine labels during triage. An issue about a bot delivering the wrong posts may need `discord` or `telegram` alongside `rss`.

Maintainers can use **Add field** on an issue in this repository. These fields belong to the personal account. Keep them restricted and unpinned, and use them only in this repository. The automation copies initial values from the public form. Treat them as contributor claims and verify the evidence during review.

| Field | What to record |
| --- | --- |
| Decision | Needs review, Needs evidence, Accepted, Duplicate or Declined. Acceptance records the editorial decision. Track publication and closure separately. |
| URL | The canonical public learning or publisher page. Keep private feed links and credentials out. |
| Topic | The full catalog key, such as `articles-research/engineering-publications` or `articles-research/personal-blogs/systems`. |
| Price | Free, Freemium or Paid for the verified material. Leave unknown pricing unset. |

### Check new community submissions

Apply [the community rule](../CONTRIBUTING.md#new-community-submissions) only to new suggestions after issue #7 and new direct community PRs. Leave existing listings, earlier submissions (including later edits), internal editorial discovery, corrections, moves and restores under their original rules. For a PR implementing an earlier issue, follow the original proposal.

1. Require an English collection, platform, publication or structured course. Verify the main URL, two independently useful computing materials and different learning goals. One lab with several steps, variants, formats, downloads or translations counts once. A single-page course can provide two named lessons or section links.
2. Check the publisher relationship and AI disclosure. Review the materials yourself. Ask for a qualifying collection when a single item was proposed. Keep earlier single-item examples in this guide for maintenance only.
3. The [collection evidence workflow](../.github/workflows/collection-evidence.yml) reviews open issues on creation and edits. The [offline checks](../scripts/collection-evidence.ts) recognize the `[Resource]` prefix, resource suggestion label or form headings. They compare the main URL with the active catalog and previous open and closed suggestions, ignoring common tracking parameters and trailing slashes. They never fetch submitted links.
4. The workflow adds missing `catalog` and `resource: suggestion` labels and sets an unset type to `Task`. It initializes Decision to `Needs review` for complete submissions. Missing evidence, a possible duplicate or an existing `needs evidence` label starts the review at `Needs evidence` with that label. Review the Actions summary for any gaps.
5. URL uses the public HTTPS collection link with tracking parameters removed. Topic uses a unique match to a full catalog path, a breadcrumb or a topic name. Price accepts Free, Freemium or Paid. Missing, unsafe or ambiguous values and Unsure pricing stay blank. On edits, automation can fill missing values but never replaces populated fields, removes labels, accepts or closes a proposal. Reconcile the decision and labels manually after checking the conversation. Verify redirects and learning goals independently.
6. Use **Run workflow** on `main` for a read-only check of the Actions identity’s field permissions, configured IDs and options. This reads the permission flag on issue #7 and never invokes the submission handler. If the owner recreates a field, update its ID in the script and rerun `bun run check:forms`. Keep the fields restricted and unpinned.

### Check the conversation before recording a decision

Read the maintainer’s latest direction and any subsequent replies for each URL. If a maintainer asks whether to list a publisher’s collection instead of a single guide, leave the choice open until the scope is resolved. Keep the original proposal in `URL`. Use `Needs evidence` and the `needs evidence` label while a reply is needed. Link the unanswered question in the review and avoid duplicate requests.

Review the collection separately once the publisher responds. Record `Accepted` only for the exact scope a maintainer approved. A pending request for an optional feed can coexist with explicit approval of a listing. A local draft or an existing field value alone cannot establish that approval.

### Who does what

A reporter describes what happened. An editor verifies the evidence and proposes the smallest correction. A reviewer checks both the intended result and what should remain unchanged. The maintainer confirms the deployed result or records the follow-up still needed. One person may perform several of these tasks. An issue records a request. It never modifies a listing or the running worker by itself.

```mermaid
flowchart TD
    A["Suggestion, audit or correction"] --> B{"Safe to discuss publicly?"}
    B -->|No| C["Private report"]
    B -->|Yes| D{"Matching report open?"}
    D -->|Yes| E["Add evidence to it"]
    D -->|No| F["Choose a form or propose a PR"]
    E --> G{"Can the editor verify it?"}
    F --> G
    G -->|Unclear| H["Record the gap and ask for an example"]
    G -->|Out of scope| I["Explain the decision"]
    G -->|Yes| J["Prepare a change and a comparison"]
```

An editor can also start from a direct pull request, an approved discovery shortlist or an RSS audit. Preserve the evidence in the PR if there is no issue. The [resource discovery workflow](maintenance.md#discover-new-resources) presents a shortlist and waits for selection before adding candidates. The [live RSS audit](maintenance.md#rss-reader) produces a report. Review its findings before turning them into rules.

## Review the material

For new submissions, [check community scope](#check-new-community-submissions) before applying the format-specific review below.

### Establish identity first

Open the original publisher page and follow the learner’s path. Record the final stable URL, author or institution, check date, concrete activity, expected background, account requirements and price. Prefer a direct HTTPS link. Remove tracking and session parameters, preserve functional queries and fragments, and reopen the cleaned URL.

Search the checkout by hostname, title, original URL and final URL. Run commands in this guide from the repository root. Replace the example values with the candidate’s public details.

```sh
rg -inF -- 'example.org' data/resources data/paused.json data/resource-moves.json data/catalog-settings data/rss
rg -inF -- 'Example SQL Lab' data/resources data/paused.json
```

| Search result | Next decision |
| --- | --- |
| Exact URL already listed in the same topic | Update the existing object if its facts changed. Skip a duplicate suggestion. |
| Exact URL in another topic | Add a membership only if it serves a distinct learning need. Preserve shared fields. |
| Different URLs redirect to the same content | Verify the stable destination and inspect the move history before consolidating. |
| Same host, different exercises or courses | Compare what learners actually do. Existing separate activities can keep separate pages. For new community proposals, request the parent collection. |
| URL in the paused list or move registry | Investigate the earlier decision. Restore or follow the current destination as appropriate. |
| An open PR proposes the same material | Coordinate with its author. A shared topic file may contain independent changes. |
| No match | Evaluate the candidate on its merits. |

### Decide whether it belongs

```mermaid
flowchart TD
    A{"New community proposal?"} -->|Yes| M{"Collection or course with two independent learning goals?"}
    M -->|No| N["Request a qualifying collection and two examples"]
    M -->|Yes| B{"Can a learner study or practice computing?"}
    A -->|No| B
    B -->|No| C["Decline and explain why"]
    B -->|Yes| D{"Full English material verified?"}
    D -->|Unclear| E["Hold for evidence"]
    D -->|No| F["Look for a complete English edition"]
    D -->|Yes| G{"Primary format"}
    G -->|Video| H["Check audio, lessons and scope"]
    G -->|Publication| I["Check a collection of technical writing"]
    G -->|Other| J["Try a lesson, exercise or project"]
    H --> K{"Meets the format rules?"}
    I --> K
    J --> K
    K -->|Yes| L["Confirm price and choose a topic"]
    K -->|No| C
```

| Material | What to verify |
| --- | --- |
| Course, university material or guided project | Check the syllabus, a lesson, instructions and an assignment or outcome. Distinguish prerequisites from things the resource teaches. |
| Practice platform, lab, educational game or interview preparation | For new community submissions, verify two independent activities in the collection. For each, identify a runnable task, challenge, feedback mechanism or worked solution. A standalone utility or empty playground supplies too little instruction. |
| Journal, research repository, proceedings or technical publication | Review several written pieces and link to the collection or a stable topical index. A single article can support the recommendation. |
| Personal blog, team blog or multi-author archive | Choose **Personal Blogs**, **Engineering Publications** or **Technical Articles** based on authorship and scope. For [Personal Blogs](../data/resources/articles-research/topics/personal-blogs/), choose one subject file based on recurring themes. Check that the archive contains substantive computing work. |
| Product homepage, generic documentation, API reference, newsletter or podcast | Look for a qualifying course, lab collection or written archive within the site. Decline the original suggestion if none fits. |
| Multilingual site | Verify complete English lessons, instructions, exercises and assessment material. Link to the English edition or a fully eligible series. Hold uncertain candidates. |

### Classify a personal blog

Read an older and a recent entry before deciding which subject recurs. Confirm the author, English text, access and pricing separately. Give readers a starting point, a reason to choose it and a task with a checkable result. Record the original HTTPS article in [reading.json](../data/catalog-settings/reading.json) under the exact resource URL. Check the same publisher host, update all memberships and preserve `addedAt`. Avoid temporary RSS detail links. A new price, version, superlative or numeric claim needs supporting evidence.

Run `bun scripts/validate.ts --review` for a local candidate list in `.performance/seo/editorial-review.json`. It flags summaries that match after removing the resource name, repeated curly-quoted titles within one summary, repeated closing sentences on at least five distinct URLs and possible time-sensitive claims. Review the full text with the publisher. Treat each match as a prompt to check the evidence. Record the date, source and outcome of the review. Keep access warnings for inconclusive network failures. Label paid placements visibly, add `rel="sponsored"` to paid outbound links and keep editorial selection independent.

Choose **Articles & Research → Personal Blogs** for an individual author’s technical archive. Link to the readable English archive. Use the author byline and several articles to distinguish a personal blog from a company publication. A social profile can help establish authorship. A dated article provides evidence of activity.

1. Check the author, language, access terms and recurring technical subjects. For an active-blog search, record a qualifying article URL and its original publication date within the requested window. A feed refresh, an edit or the catalog’s `addedAt` date cannot establish when a post first appeared.
2. Select one subject from the table. For mixed archives, choose the subject that best describes the recurring lessons. For example, place database engine internals under **Databases** and general memory management under **Systems Programming**, even if both authors use Rust.
3. Search all subjects for the URL and its redirects. To reclassify a blog, move the complete entry between files in one change. Preserve its URL and `addedAt`. A subject change alone needs no redirect or RSS pin.
4. Run `bun run validate`. Check the blog in its subject and in **All** on the parent page. Verify the detail breadcrumb and the outbound link. After the worker republishes, check the subject under **RSS → Filters → Personal Blogs** and its matching **Views** preset. The parent filter still includes every subject. When adding or renaming a subject, review [RSS views](../data/rss/views.json) and run `bun run check:rss`.

| Subject | Recurring themes | File |
| --- | --- | --- |
| AI & Machine Learning | Models, training, inference and evaluation | [ai.json](../data/resources/articles-research/topics/personal-blogs/ai.json) |
| Software Engineering | Architecture, testing, teams and engineering practice | [software-engineering.json](../data/resources/articles-research/topics/personal-blogs/software-engineering.json) |
| Web Development | Browsers, accessibility and web applications | [web.json](../data/resources/articles-research/topics/personal-blogs/web.json) |
| Mobile Development | Native and cross-platform apps | [mobile.json](../data/resources/articles-research/topics/personal-blogs/mobile.json) |
| Programming Languages | Language design, type systems, libraries and compilers | [languages.json](../data/resources/articles-research/topics/personal-blogs/languages.json) |
| Systems Programming | Operating systems, memory and performance | [systems.json](../data/resources/articles-research/topics/personal-blogs/systems.json) |
| Cloud & Infrastructure | Networking, deployment, operations and reliability | [infrastructure.json](../data/resources/articles-research/topics/personal-blogs/infrastructure.json) |
| Databases | Storage, indexing, queries and transactions | [databases.json](../data/resources/articles-research/topics/personal-blogs/databases.json) |
| Data Science & Algorithms | Algorithms, statistics, visualization and analysis | [data-science.json](../data/resources/articles-research/topics/personal-blogs/data-science.json) |
| Developer Tools | Editors, version control, shells and builds | [tools.json](../data/resources/articles-research/topics/personal-blogs/tools.json) |
| Security & Privacy | Privacy, authentication and defensive engineering | [security.json](../data/resources/articles-research/topics/personal-blogs/security.json) |
| Hardware & Graphics | Electronics, embedded software, graphics and games | [hardware.json](../data/resources/articles-research/topics/personal-blogs/hardware.json) |

For imports, append the filename without `.json` to `articles-research/personal-blogs/`. For example, `articles-research/personal-blogs/systems` maps to the collection `/resources/articles-research/personal-blogs/systems`. The parent combines all subjects automatically. Its [index.json](../data/resources/articles-research/topics/personal-blogs/index.json) contains metadata only.

### Review video submissions

Use the subject’s `video-*` topic when video is the primary teaching medium. Keep a written tutorial or coding lab in its subject when a video is supplementary.

| Submission | Decision |
| --- | --- |
| One video, talk, short, recording or one-item playlist | Decline, including a long course split into chapters within one upload. |
| Course or playlist with at least two distinct lessons | Accept when the complete series teaches a coherent subject in English. Verify English narration or an English audio track throughout. |
| Entire channel | Check older uploads, recent videos and shorts. Accept the whole channel only when it exclusively teaches in English. |
| Mixed, news, entertainment or multilingual channel | Review a specific educational playlist independently. Link only to the qualifying playlist. |
| English title or subtitles over non-English audio | Look for an English audio track or another edition. Subtitles alone are insufficient. |

Use the direct collection URL. For YouTube, a `/watch` URL still opens a single video even with a playlist parameter. The [platform rules](../data/catalog-settings/video.json) and [offline checks](../scripts/catalog-validation.ts) catch URL shapes and placement. Human review establishes language, lesson count and educational value.

### Verify price and access

Classify the material at the submitted URL. A platform can offer a free lab, a mixed library and a paid course.

| What you verified | Value in `price` |
| --- | --- |
| Complete material available without payment, even if registration is required or a certificate costs extra | `free` |
| A usable free tier with paid capabilities, or a collection with some paywalled articles | `freemium` |
| Payment required for the activity, with only a preview or trial available beforehand | `paid` |
| Login barrier, unavailable pricing or conflicting claims prevent verification | Hold the new suggestion. For an existing listing, follow the [access review](#access-and-preview-problems). |

Record account, trial and certificate conditions in the review. A successful HTTP response can still be a login page or a different product. Use public evidence and authorized access only. Leave a specific question when the price or activity remains unclear.

## Edit the catalog

### Write one complete listing

Find the category and topic under [data/resources](../data/resources/). For the fictional lab, the target is [interactive/sql-practice](../data/resources/interactive/topics/sql-practice.json). Append an object to `resources`. A contributor may use the GitHub file editor and propose a PR against `main`, or edit a local branch.

```json
{
  "name": "Example SQL Lab",
  "url": "https://example.org/sql/joins",
  "addedAt": "2026-05-17T12:00:00Z",
  "addedBy": "csbuddy",
  "description": "Practice inner and left joins with customers and orders in a browser.",
  "summary": "Write queries against a small store database and compare the returned rows with the expected result. The lab helps beginners see why an inner join drops customers who have never ordered.",
  "exercise": "List every customer and count their orders, including customers with zero orders.",
  "price": "free"
}
```

- Use a recognizable `name`. Write an original English `description` of 10–200 characters and a distinct `summary` of 100–800 characters. Describe the actual activity, organization and audience. An optional summary on the issue form becomes mandatory in the catalog.
- Credit the original addition. Use `"addedBy": "csbuddy"` for editorial entries. For a suggestion from GitHub, record the opener’s login as `addedBy`, the positive `issueNumber` and their public `addedByName` if available. The avatar and username link to the original issue. Keep the credit unchanged when correcting, moving, pausing or restoring a listing.
- For a new URL, get the UTC `addedAt` value with `date -u +%FT%TZ`. Replace the example timestamp. Preserve the first addition time across edits, moves, topic additions and restores. Future timestamps fail validation.
- Review [the resource](#review-product-coverage-in-a-resource) for `productRelated` and [its RSS posts](#review-product-coverage-in-rss) for `productRelatedFeed` separately.
- Add an optional `exercise` of 10–800 characters for a concrete task. Keep the same summary, timestamp and exercise across exact URL memberships, including consistent omission of the exercise. Review price and access facts across all copies too.
- Use `searchTitle` of 1–80 characters only when a name needs clarification. Keep the readable page in `url`. Feed addresses belong in [RSS settings](../data/rss/sources.json).
- Check the [topic schema](../data/schemas/topic.json) for allowed fields. Put review notes and supporting evidence in the PR.

### Choose a topic or propose a new one

Use the closest existing subject first. If the collection needs a new topic, explain the gap and choose a stable ID. A taxonomy change affects public paths and deserves explicit review.

```text
data/resources/
├── articles-research/
│   ├── category.json
│   └── topics/
│       └── personal-blogs/
│           ├── index.json
│           ├── databases.json
│           └── systems.json
└── interactive/
    ├── category.json
    └── topics/
        └── sql-practice.json
```

A [category](../data/schemas/category.json) requires `name`, `description` and `icon`. Each category needs at least one topic. A [topic file](../data/schemas/topic.json) requires a name and a nonempty resource list. A grouped topic instead requires a [group index](../data/schemas/topic-group.json) with a name and description plus at least one subject file. Use the topic schema for each subject. Reserve `index`, `free`, `freemium` and `paid` within a group. Never give a file and a directory the same topic ID. Include a short topic description. Category folders and topic filenames use lowercase letters, digits and hyphens, start with a letter and cannot be `page`. A nonnegative `order` controls placement. Keep temporary files outside this tree.

A display-name edit keeps the route ID. Review topic names used by RSS rules, built-in views and recipes. Renaming a folder or filename changes the public collection path. Check old links, study guides, sitemap entries and any needed route redirects. The resource move registry handles individual detail pages. Review collection redirects separately.

### Check supporting settings

Use [catalog settings](../data/catalog-settings/) when a change affects how entries appear across the site. Review any effect on existing pages before editing a shared setting.

| File | Editorial use |
| --- | --- |
| [editorial-priority.json](../data/catalog-settings/editorial-priority.json) | List exact URLs in the desired order at the start of the full catalog. Update a listed URL when it moves and remove it when paused. A name change keeps its position. |
| [study-guides.json](../data/catalog-settings/study-guides.json) | Specify a learning sequence for a collection. Every step needs a resource in that collection and a clear task. Check price-specific pages separately. |
| [learning-formats.json](../data/catalog-settings/learning-formats.json) | Describe a verified learning format by detail slug. Review the key after a URL move. |
| [preview.json](../data/catalog-settings/preview.json) and [brands.json](../data/catalog-settings/brands.json) | Review generic preview headings and supported brand names. Verify the resulting card or icon. |
| [video.json](../data/catalog-settings/video.json) | Describe platform URL formats for collections and individual videos. Test both accepted and rejected links. |
| [shared-hosts.json](../data/catalog-settings/shared-hosts.json) | Exclude shared hosting domains from popular picks when domain traffic is a poor signal for a single resource. |
| [publications.json](../data/catalog-settings/publications.json) | Choose the preferred category when the worker encounters the same URL in several categories. |

Distinguish topic order, editorial ordering, popular picks and the worker’s popularity ranking. They can put the same resource in different positions. Check [listing order](maintenance.md#resource-listing-order) before treating a ranking change as a missing entry. The [analytics report](catalog-analytics.md) is generated from the catalog. Edit the source data and let the [workflow](maintenance.md#catalog-analytics) regenerate the report.

### Import a reviewed batch

Prepare a JSON object keyed by `category/topic` for flat topics or `category/topic/subtopic` for grouped topics with arrays of complete entries. Use the [batch example](maintenance.md#import-several-resources). Keep the file outside `data/resources`. For a local file called `additions.json`, run the preview first.

```sh
bun run merge:resources --dry-run additions.json
```

Compare the proposed count with the approved list. Investigate unexpected skips, a missing topic or conflicts across repeated URLs. When the preview matches the intended change, apply it and inspect the diff.

```sh
bun run merge:resources additions.json
git diff -- data/resources
bun run validate
```

The [importer](../scripts/merge_resources.ts) targets existing topics and skips same-topic duplicates after ignoring a trailing slash. It checks shared fields before writing. It cannot determine global novelty, editorial suitability, current access or price. Correct existing objects directly. Check `git status --short` for new files that a plain diff omits.

## Maintain search attributes

Use [resource facts](../data/catalog-settings/resource-facts.json) for attributes supported by the resource or its recorded description. Key each object by its exact catalog URL. Use [the shared vocabulary](../shared/resource-facets.ts). Level, format, setup, language and duration accept nonempty arrays. Access, maintenance and license take a single value. Omit unknown attributes. An open repository alone does not establish a license. Do not infer access from price or use an account-free sample to describe a whole paid course.

For an account label, check the activity itself, record a dated `reviewed` access check in every listing and add one `access` value to its facts. Use `No account` for a public activity, `Account optional` when a learner can choose to sign in for extra features and `Account required` for a required sign-in or submission. If the condition becomes uncertain, remove the account label and record the access problem. Search never infers an account policy from a title, summary or price.

Explicit values override text hints for that dimension. The same vocabulary drives resource search, comparison and collection filters. Update the fact key when moving a URL. Run `bun run validate` to catch orphaned entries, duplicate options and invalid values. Run `bun run check:search` for multiword intent and label regressions.

Run `bun scripts/validate.ts --review` to inspect repeated sentences and claims that may change with time. A shared instruction or technical warning can be appropriate. Remove boilerplate only if the remaining summary explains the resource, still differs from its short description and stays consistent across all listings. Review time-sensitive claims against the publisher before changing them or setting a review date.

## Maintain existing resources

### Choose the scope of the change

```mermaid
flowchart TD
    A["Existing resource"] --> B{"What changed?"}
    B -->|Facts| C["Correct all affected listings"]
    B -->|Membership| D{"Still listed elsewhere?"}
    D -->|Yes| E["Edit only the affected topics"]
    D -->|No| F["Review full removal and dependencies"]
    B -->|Address| G{"Same material at a verified URL?"}
    G -->|Yes| H["Move and preserve history"]
    G -->|Unclear| I["Recheck access"]
    G -->|Retired| F
    B -->|Feed only| J["Keep the listing and review RSS"]
    F --> K["Pause unavailable material or remove a duplicate"]
```

For a price, summary, exercise or topic correction, inspect every membership and keep the original timestamp. Every listing of a URL must agree on price, access status and check date. Record a real UTC date no later than today. A topic-only removal leaves the resource active elsewhere. Check for an empty topic and for [study guide steps](../data/catalog-settings/study-guides.json) that rely on membership in that specific collection or price filter.

### Access and preview problems

Retry the direct page through the publisher’s official navigation. If an existing activity remains uncertain, record the actual check date on the listing. The example below is a field fragment.

```json
{
  "accessCheck": { "status": "unconfirmed", "date": "2026-06-18" }
}
```

The detail page warns readers about unconfirmed access. [Popular picks](../shared/popular.ts) skip these entries. After verifying the activity and price again, set the status to `reviewed` and record that check date. A broken publisher preview or icon alone calls for [metadata investigation](maintenance.md#site-previews-and-icons). Compare the editorial summary with the fetched preview before rewriting either one.

### Move a resource without losing its history

Suppose the SQL lab moves to a learning subdomain. First confirm it is the same activity. An unrelated replacement should go through its own review.

**Record both versions.** Capture the old detail slug and all topic memberships before editing. Update each listing to the verified destination and retain `addedAt` and any exercise. If the target already exists, reconcile the records and original dates first.

**Check the slugs.** The [slug logic](../shared/resource-slug.ts) uses the URL, including a digest for non-root pages. Run the following lookup before and after the edit with the matching URL.

```sh
bun -e 'import { all } from "./shared/catalog"; console.log(all.find(row => row.url === process.argv[1])?.slug)' 'https://example.org/sql/joins'
```

**Add the verified pair to [data/resource-moves.json](../data/resource-moves.json).** Ensure each previous URL and old slug occurs once. Point earlier redirects straight at the active destination if it moves again.

```json
{
  "previous": "https://example.org/sql/joins",
  "current": "https://learn.example.org/sql/joins",
  "fromSlug": "example.org-sql-joins-d63dd0167c",
  "toSlug": "learn.example.org-sql-joins-f724e4488f"
}
```

**Update dependent files.** Search for both addresses, slugs and hostnames in study guides, learning formats, RSS pins, catalog-only exclusions, source rules and built-in views. Verify the feed separately. A new host can have a different publishing system.

**Test the move.** Verify that the old detail URL redirects permanently to the new one and keeps query parameters. Check the new detail page, topic links, saved URL migration and imported bookmarks. The [redirect configuration](../web/next.config.ts), [saved resource store](../web/app/store.ts) and [announcement history](../worker/rss/announcements.ts) consume the same registry.

### Pause, remove or restore

| Situation | Action and follow-up |
| --- | --- |
| One duplicate membership | Keep the correct occurrence. Inspect every other topic and leave valid memberships in place. |
| Course retired or destination now unrelated | Remove active memberships for that URL. Preserve each full topic or subtopic key, reason and full entry in [data/paused.json](../data/paused.json), including the original timestamp and exercise. |
| Entire listing outside the archive scope | Document the reason, remove the affected entries and reconcile references. Avoid redirecting readers to unrelated material. |
| Paused activity returns | Recheck language, ownership, access, price and relevance. Restore eligible memberships and remove the paused records for the active URL together. Preserve the original date. Verify any new address as a move. |
| Only the feed is unsuitable | Preserve the catalog record. Evaluate a narrower feed or an RSS-only exclusion. |

A paused URL cannot remain active in another topic. Before a full removal, check pins, source-specific filters, views, redirects, study guides and any category left empty. Validation also rejects a move to an inactive URL. Decide how to retire or update historical redirects with the reviewer.

## Follow a resource into RSS

After a catalog change, the web build and worker use the same editorial data in different ways. The web app serves collections, detail pages, search and saved links. The worker tracks catalog history and discovers feeds across categories, including labs, courses and practice platforms.

```mermaid
flowchart TD
    A["Reviewed topic and subtopic files"] --> B["Web catalog and search index"]
    A --> C["Worker inventory by exact URL"]
    B --> D["Archive and resource pages"]
    C --> E["Resource history"]
    C --> F{"Eligible for feed discovery?"}
    F -->|No| G["Keep catalog access"]
    F -->|Yes| H["Pin or discover a feed"]
    H --> I["Select recent articles"]
    E --> J["Eligible new resource announcements"]
    I --> K["RSS publication"]
    J --> K
```

### One URL can produce two kinds of posts

| Signal | What starts it | How to investigate |
| --- | --- | --- |
| **New resource** with `kind: "resource"` | First eligible appearance of a catalog URL after the worker establishes its baseline | Inspect `addedAt`, URL history and the move registry. The link points to a CSBuddy detail page. |
| Publisher article | A dated post from a selected public feed or supported index | Inspect discovery, the feed cache, article identity and the publisher rules. The link points to the article. |

The first successful inventory import sets the baseline without announcing every entry. Later, a previously unseen URL qualifies when its addition date is after that baseline and within the 30-day retention window. A known previous URL in the move registry suppresses an announcement for its replacement. Adding a topic membership, correcting an entry or restoring a URL already in history does not create a fresh announcement. A previously announced item may remain visible until expiry.

**An RSS-only exclusion controls publisher ingestion.** A new catalog-only lab can still receive a CSBuddy announcement because [announcements](../worker/rss/announcements.ts) use the full inventory. Preserve worker storage and the original addition date. Replacing the database changes the baseline.

### Review product coverage in a resource

Inspect the exact collection linked in the catalog, including when it has no feed. Look for repeated releases, tutorials, integrations or case studies about a product the author or publisher develops. Free tools can qualify. Check examples from different dates when available. A company byline, an isolated mention, general engineering work or coverage of third-party tools alone is insufficient. Assess promotional intent separately.

Set `productRelated` to `true` for recurring coverage. Use `false` for a confirmed negative review or omit the field when uncertain. Preserve a previous review until verified. Keep the decision consistent across listings of the same URL. A true value adds a short note below the resource summary. Review `productRelatedFeed` independently because a feed can cover a different collection.

### Review product coverage in RSS

Check the posts that actually appear under **Latest from** or inspect the verified publisher feed. Exclude catalog announcements and recommendations from other sources. Compare recent posts from different dates with the publisher’s product documentation. Cite examples and any contrary evidence in the review. A company blog can publish independent engineering articles. A useful tutorial can also explain the publisher’s product.

| Evidence | Resource JSON |
| --- | --- |
| Recurring coverage of the publisher’s own products, such as releases, integrations or usage guides | Set `productRelatedFeed` to `true`. |
| A representative sample shows no recurring product coverage | Set it to `false`. |
| No feed found, attribution unclear or evidence insufficient | Omit the field for a new listing. Keep an existing review pending verification. |

Keep the value consistent across every listing of the same URL. Revisit it when the selected feed changes. On resource pages, only a true value with current posts from that resource adds a short note below **Latest from**. This field has no effect on article selection, ranking or delivery.

### Resolve a shared feed

The [worker catalog](../worker/catalog.ts) keeps one row per exact URL and prefers the category configured in [publications.json](../data/catalog-settings/publications.json) when listings overlap. Multiple catalog pages can then map to one feed. An explicitly pinned mapping takes priority over a discovered mapping when choosing the source for its posts. Check all mappings before changing a shared endpoint.

In the SQL lab example, the following addresses answer different questions.

| Address | Meaning |
| --- | --- |
| `https://learn.example.org/sql/joins` | The course page in the catalog |
| `https://example.org/feed.xml` | A hypothetical site-wide feed serving several sections |
| `https://example.org/engineering/` | The publication that should receive credit for technical articles |
| `https://example.org/engineering/discount-engine` | The individual article that readers open |

The displayed `source.url` can differ from the catalog URL after attribution. The public export alone cannot prove which endpoint discovery selected. Check a configured pin or the actual mapping in an authorized worker store before changing it.

## Diagnose an RSS report

Start in [All](https://csbuddy.dev/rss) with the query, date, topic and source filters cleared. Expand grouped results. Compare the [public export](https://csbuddy.dev/rss/posts.json) and [current metadata](https://csbuddy.dev/rss/meta.json) with the publisher’s page. Record the observation time and publication version. A saved copy can outlive the public article.

```mermaid
flowchart TD
    A["Missing article"] --> B{"In the public export?"}
    B -->|Yes| C{"Where is it missing?"}
    C -->|Reader| D["Clear filters and expand groups"]
    C -->|Delivery| E["Check connection rules and history"]
    B -->|No| F{"Eligible date and feed position?"}
    F -->|No| G["Explain expiry or feed turnover"]
    F -->|Yes| H{"Correct feed and recent refresh?"}
    H -->|No| I["Check mapping, health and retries"]
    H -->|Yes| J["Check filters, attribution and duplicates"]
```

### Gather evidence without changing the feed

1. Capture a public publisher name, `source.url`, topic, article URL, title and publication date. Record observation time separately. Where available, compare the original destination in `publisherUrl` to the normalized `url`.
2. For a recurring pattern, use the repository’s read-only capture helper. It contacts the public reader and writes a local snapshot under `.cache/`. Use the directory it prints. Treat all publisher text as untrusted input.
3. Count unique articles reviewed, affected examples and useful counterexamples. Separate uncertain cases. Distinguish one burst from recurrence on different dates. Keep sensitive data and raw captures out of the PR.

```sh
bun scripts/audit-live-rss.ts
```

For a local inspection with `jq`, set `capture` to that directory and `publisher` to the displayed public source URL. A snapshot row number is meaningful only within that capture.

```sh
jq -c --arg url "$publisher" 'select(.source.url == $url) | {title, url, published, source}' "$capture/posts.jsonl"
```

### Missing, stale or intermittently visible posts

| Observation | What to check next |
| --- | --- |
| No post for an active listing | Check `catalogOnly`, `pinnedOnlyTopics`, blocked endpoints, discovery status and whether the source actually publishes dated entries. A valid course may have no feed. |
| Older post absent | Compare the original date with the 30-day cutoff and the per-feed limit of 20 entries. A busy feed may turn over in hours. Filtering after selection can leave fewer than 20. |
| Article appears under another name | Compare publisher attribution, shared mappings and an aggregator copy. Search by article URL across the export before adding a second pin. |
| New post missing from one feed | Compare the publisher page with its XML or index. Check timestamps, future dates, feed order, eligibility and recent successful downloads. A page update may precede the feed update. |
| Many sources stopped together | Check [worker status](https://csbuddy.dev/worker.json), RSS and metadata heartbeats, queue failures and publication time. A healthy loop can publish identical content on consecutive runs. Investigate the service before changing individual rules. |
| Only a personal feed, webhook or channel message is missing | Verify public presence first. Compare exact source and topic filters, schedules, exclusions and delivery history. Follow [Connections diagnostics](rss-connections.md#diagnose-a-missing-delivery), [Discord troubleshooting](discord.md#troubleshooting-and-removal) or [Telegram recovery](telegram.md#delivery-and-recovery). |
| A saved view or recipe behaves differently | Compare **All** with the preset and the individual user’s saved settings. Check for stale source URLs or renamed topics. Test the preset on a fresh profile. |

The worker schedules successful refreshes between ten minutes and one day. Discovery misses and transport failures have different retry schedules. Respect rate limits and `Retry-After`. See [RSS operations](maintenance.md#rss-reader) before assuming that a missing article needs an editorial intervention.

## Choose an RSS rule

Store publisher-specific decisions in [data/rss](../data/rss/README.md). Use generic code for capabilities shared by publishers. When the existing settings cannot express a verified requirement, describe the missing capability, update the format and tests together and leave publisher values in JSON.

### Choose the correct stage

```mermaid
flowchart TD
    A["Eligible catalog page"] --> B{"Verified pin?"}
    B -->|Yes| C["Configured endpoint"]
    B -->|No| D["Discover an eligible public feed"]
    C --> E{"Input format"}
    D --> F["RSS or Atom entries"]
    E -->|XML| F
    E -->|Dated HTML index| G["Extract dated excerpts"]
    F --> H["Check article and section rules"]
    H --> I["Normalize and limit XML entries"]
    I --> J["Retain recent cached posts"]
    G --> J
    J --> K["Apply source rules and attribution"]
    K --> L["Resolve duplicates and publish"]
```

The [XML parser](../worker/rss/feeds.ts) can use category metadata before selecting up to 20 entries. The [publication step](../worker/rss/posts.ts) also checks cached entries and applies source-specific rules. Moving a condition between these stages can change which posts fill the available positions.

| File | Use it for | Verify before merging |
| --- | --- | --- |
| [sources.json](../data/rss/sources.json) | Pin or replace a feed, select an index, exclude a listing, block a shared endpoint or limit discovery by topic | Exact catalog URL, dated articles, scope of every affected mapping and the behavior after removing the rule |
| [publishers.json](../data/rss/publishers.json) | Credit a site-wide publication while retaining a course or exercise as the source for selected paths | Displayed name, URL and topic on both a reassigned article and a preserved one |
| [filters.json](../data/rss/filters.json) | Exclude irrelevant content or constrain sections, languages and source-specific matches | Which hostname and path the rule sees, examples removed, examples retained and any empty results |
| [normalization.json](../data/rss/normalization.json) | Group revisions, identify the same article across hostnames, clean summaries or expose tags and discussion links | Stable article identity, distinct articles, original date and usable outbound link |
| [rights.json](../data/rss/rights.json) | Apply a publisher’s excerpt limit, distribution restriction or exclusion through the [publisher request workflow](publisher-requests.md) | Compare displayed and exported text, check affected delivery channels and preserve unrelated publishers on shared hosts |
| [views.json](../data/rss/views.json) | Correct a built-in reader view, topic, date window or source selection | Unique ID, current references and expected posts with other filters cleared |
| [recipes.json](../data/rss/recipes.json) | Correct a Connections preset, provider, schedule, topic or limit | Existing view ID, valid template fields and preview output without sending a message |

### Select, exclude or restore a feed

- **Prefer a verified section feed.** Confirm ownership, intended language, recent dated items and a representative technical article. Pin the exact catalog URL to its public HTTPS feed. When the pin is removed, discovery can resume for eligible sources.
- **Use the available index mode.** `datedIndex` reads article headings, links and timestamps from an HTML listing. `sectionIndex` limits changed XML responses to links from the specified section page. Choose one mode per pin. Test missing timestamps or an empty index as well as success.
- **Exclude one listing.** Remove its pin and add the readable URL to `catalogOnly`. Other resources can still use the same feed. For a topic in `pinnedOnlyTopics`, an explicit pin is required for participation.
- **Block a shared endpoint.** Confirm that no listing should use it. Set the base URL and any required query values in `blockedFeeds`. Remove conflicting pins. The worker detaches matching cached mappings. A broader block can affect several publishers.
- **Restore deliberately.** Recheck the publisher and undo only the restriction that caused the exclusion. Verify topic eligibility, remaining endpoint blocks and any required pin. Confirm a successful refresh before declaring recovery.

### Correct attribution without suppressing good articles

Suppose the SQL lab’s feed contains both lab updates and substantial engineering articles. An illustrative entry in the `publishers` array could credit engineering articles separately.

```json
{
  "host": "learn.example.org",
  "name": "Example Engineering",
  "url": "https://example.org/engineering/",
  "topic": "Engineering Publications",
  "onlyPaths": ["/engineering/"]
}
```

The host identifies the catalog page. The path condition examines the article. Confirm that `/engineering/discount-engine` changes credit and `/sql/lesson-update` retains the original resource. Use `keepPaths` for explicit exceptions or `keepSourcePath` to preserve articles under the source URL. Review the effect on source filters in Connections and saved views.

### Separate useful articles from noise

For the same fictional publisher, two coupon pages appear under `/deals/`. The engineering article explains how to implement a discount engine. A title rule matching “discount” would hide the useful article. If the entire path is promotional, use a scoped entry in `filters.json` under `exclude`.

```json
{
  "hosts": ["example.org"],
  "path": "^/deals/"
}
```

| Test case | Expected outcome |
| --- | --- |
| `https://example.org/deals/hosting` | Exclude the promotion. |
| `https://example.org/engineering/discount-engine` | Keep the technical explanation with the engineering credit. |
| `https://other.example.org/deals/algorithms` | Leave this different host untouched. |
| A legitimate computing article appears under the same deals path | Stop and narrow the rule. Recheck the section feed, category or a more precise condition. |

Conditions in one exclusion must match together. Separate exclusions are alternatives. Regular expressions are case-insensitive. Exact host lists, path prefixes and tags have their own matching rules. Keep patterns short and test the real URL shape.

- `sections` checks same-host XML entries before the limit. An exclusion wins. Where inclusions exist, one matching inclusion is sufficient. An aggregator linking to another domain may need a different approach.
- `sourceRules` restricts a catalog source by topic, host, URL or path. Use it when a notice belongs to a specific journal or a query parameter identifies the intended page.
- `languages` supports a word threshold, a set of text patterns or a title and summary pair. Test English content containing foreign names, code or quotations. Prefer an English edition when one exists.
- For suspected spam, document repeated behavior and distinguish it from syndication, regular series, commercial technical writing and reporting about scams. Leave uncertain examples for follow-up.

### Repair article identity and presentation

| Symptom | Review and boundary case |
| --- | --- |
| Publisher and aggregator show the same article | Compare normalized URLs. Direct coverage takes priority over an aggregator topic for a matching identity. A separate analysis linking to the same project can be a distinct article. |
| Revision URLs repeat one page | Use a scoped `revisions` rule to remove only verified revision parameters. Preserve functional queries and signed destinations. Check older links and expiry. |
| Alternate domains duplicate the same paper | Use `identities` with a preferred host, aliases and an expression whose first capture is a stable article ID. Verify two aliases of one paper and a second, different paper. |
| Two articles collapse into one | Inspect the captured ID, redirects and query handling. Narrow the rule and test both original links. A title match alone cannot establish identity. |
| Date moves forward on every edit | Compare first publication, update time and indexed dates. The worker normally retains the existing publication date for a known URL. A dated index can supply an earlier date. Avoid inventing a timestamp to force inclusion. |
| Summary contains boilerplate, category labels or discussion statistics | Review `summaries` for the relevant host. Test trimming, tags, literal code elements and discussion extraction against a normal paragraph. Verify visible text and the outbound destination separately. |
| Broken title, link or date affects many unrelated publishers | Reduce the problem to a small XML or HTML fixture. Investigate the generic parser and add regression coverage instead of maintaining a list of unrelated exceptions. |

## Verify and review

### Build the evidence

For each change, write down the observed behavior, the intended result and at least one case that should remain intact. Use synthetic inputs for automated tests. Keep proof of live behavior separate from a local replay.

| Change | Positive check | Boundary or failure check |
| --- | --- | --- |
| Add a resource or membership | Find it by name and URL, open the topic and detail page, verify **Visit website** and any exercise | Confirm one detail page for repeated URLs and a consistent price and summary. |
| Correct price or access | Check the visible badge, warning and relevant price page | Check study guide steps and any other membership that still carries an old value. |
| Move a URL | Follow the old detail route with a query string and check the new canonical page | Check a saved old URL, a backup import, the original date and references to previous destinations. |
| Pause or restore | Check the intended listings, paused record and direct destination | Confirm valid siblings remain and a paused URL is absent from active topics. |
| Change a feed, filter or publisher | Reproduce the report and inspect the selected source, date and article URL | Preserve an unrelated source, a useful sibling and retry handling. Test empty results and stale cache where relevant. |
| Change a view or recipe | Open the default view or preview a new draft with sample data | Check a fresh profile, an unrelated preset and narrow screens. Keep real receivers out of the test. |

### Run the relevant checks

Use the Bun version pinned in [package.json](../package.json). Install dependencies with `bun install --frozen-lockfile`. Run the checks that cover your diff. For a GitHub web edit, record which checks you expect CI to run.

```sh
git status --short
bun run validate
bun run check:rss
bun run lint
bun run format:check
git diff --check
```

| Scope | Additional verification |
| --- | --- |
| Category, topic, price, membership or ordering | `bun run build:catalog`, `bun run check:search` and `bun run check:ranking`. Inspect the affected collections and related resources. |
| Preview or icon | `bun run check:previews`. Check that a missing preview leaves the editorial summary readable. |
| RSS selection or cleanup | Add focused cases to [quality checks](../worker/tests/check-rss-quality.ts). Use [configuration tests](../worker/tests/check-rss-config.ts) for reload behavior and [store tests](../worker/tests/check-rss-store.ts) for persistence. |
| RSS file format | Update the [rule definitions](../data/rss-config.ts) or [reader definitions](../data/rss-schemas.ts). Run `bun run schemas:rss` before validation and include the [generated schemas](../data/schemas/rss/). Ordinary data changes use the existing schemas. |
| Connections or channel impact | Run the affected suites from `bun run check:connections`, `bun run check:discord` and `bun run check:telegram` with the project fixtures. Confirm behavior on a newly matched event. |
| Public pages, redirects or reader interface | Use the local server below for site, SEO and reader checks. Browser tests need Chromium. |
| Documentation | Run `bun scripts/check-guides.ts`. Follow the affected links on the built site. |

Validation covers structure, cross-file references and selected consistency checks. It cannot establish teaching quality, language throughout a series, pricing or the correctness of a live feed. The [CI workflow](../.github/workflows/ci.yml) runs additional checks. The [open PR overlap check](../.github/workflows/open-pr-overlap.yml) is advisory. Read its warnings and reconcile overlapping proposals before merging.

### Inspect a local build

In one terminal, use a fresh temporary directory so the fixture cannot overwrite your regular database. The [fixture](../worker/tests/rss-fixture.ts) supplies synthetic articles and previews. Leave the live worker stopped for this directory.

```sh
export CSBUDDY_STORAGE="$(mktemp -d)"
bun worker/tests/rss-fixture.ts
bun run build
bun run start --hostname 127.0.0.1 --port 3000
```

In another terminal, check the production build. If port 3000 is occupied, use the same free port in both terminals.

```sh
export SITE_URL=http://127.0.0.1:3000
bun run check:site
bun run check:seo
bun run check:rss-ui
```

Check the affected page manually too. Test its topic, search, price filters, detail page and saved state where relevant. For RSS, inspect article links, attribution, grouping, summaries and a narrow viewport. Synthetic posts exercise the reader and storage. To prove a publisher rule, also use a representative parser fixture or a dated source comparison. Stop the server and unset the environment variables when finished.

### Prepare the pull request

Use the [PR template](../.github/PULL_REQUEST_TEMPLATE.md). Link the issue, identify the exact files and explain who else could be affected. Include the checks run, any unavailable evidence, deployment needs and a way to undo the change. Keep changes to other publishers or unrelated catalog topics separate.

A reviewer should be able to reproduce a decision from a short note like this.

> **Report** — The SQL lab’s feed showed two hosting coupons. The site also published a technical article about discounts.
>
> **Evidence** — In a local sample, two promotional URLs use the deals path. The technical article uses the engineering path. Another host has the same deals path.
>
> **Change** — Limit the exclusion to the original article host and deals path. Keep the lab listed. Preserve the engineering article and the other host.
>
> **Verification** — Record the actual test results, any useful posts lost and the date of the next public check. If a legitimate deals article appears, narrow or remove the exclusion.

Use a closing reference only when the PR resolves the issue. If more evidence or a rollout is pending, say what remains and who will check it. For an inconclusive report, document the missing fact and a concrete way to recheck it. For a declined proposal, explain the applicable criterion and what would make a revised submission useful.

## Publish and follow up

### Know when a change takes effect

```mermaid
sequenceDiagram
    participant Editor
    participant Reviewer
    participant Worker
    participant Reader
    Editor->>Reviewer: Evidence, JSON diff and test results
    Reviewer->>Editor: Confirm scope or request changes
    Editor->>Worker: Deliver reviewed rules or a rebuilt inventory
    Worker->>Worker: Validate the complete rule set
    alt Invalid live edit
        Worker-->>Editor: Warn and keep the last valid rules
    else Valid edit
        Worker->>Worker: Reconcile mappings and cached posts
        Worker->>Reader: Publish changed results
        Editor->>Reader: Compare affected and preserved posts
    end
```

A maintainer makes the reviewed files available to the appropriate service. A successful merge alone does not establish what a running instance has loaded.

| Changed input | How it reaches readers |
| --- | --- |
| Catalog entries, topic structure, moves or catalog settings | Rebuild the affected web and worker artifacts together. Restart the worker with the updated inventory and persistent storage. Rebuild the [Discord](../discord/README.md) and [Telegram](../telegram/README.md) images when their catalog inputs change. |
| Worker RSS settings | The running worker checks `sources.json`, `publishers.json`, `filters.json`, `normalization.json` and `rights.json` before each polling batch. A packaged image contains a snapshot. Redeploy the updated image or use the documented read-only [directory mount](../data/rss/README.md#validate-and-apply). |
| Reader views and Connections recipes | Rebuild the web application. Compare built-in defaults with existing browser views and stored connection settings. Check any user-specific migration separately. |
| Schemas, generic parsing code or database changes | Deploy compatible code and data. Review [deployment and recovery](maintenance.md#deployment-checks-and-recovery) and back up storage before a schema upgrade. |

The [reload logic](../worker/rss/rules.ts) checks the worker files together against the current inventory. Publish related changes as one reviewed set. A syntactically valid intermediate edit can still have the wrong effect. The running worker rejects invalid edits at the next check, logs a warning and keeps its previous settings. Startup requires valid files.

Attribution can change using cached posts. Parser changes can clear validators and queue a fresh download while retaining retry delays. An unchanged HTTP response, a publisher failure or an incomplete refresh can leave older results temporarily visible. Check the [worker loop](../worker/rss/loop.ts) and [store](../worker/rss/store.ts) before forcing a retry.

### Verify the deployed result

1. Record the revision or image, environment, deployment time and first successful relevant refresh. Check [worker health](https://csbuddy.dev/worker.json) and the [publication metadata](https://csbuddy.dev/rss/meta.json). Aggregate health alone cannot prove a particular feed succeeded.
2. For catalog changes, verify the actual page, search result, topic, price and destination. Revisit old links and saved URLs for moves. Check the expected announcement behavior against the existing worker history.
3. For RSS changes, compare the original article URLs, expected source and preserved examples against a fresh public export. Review new arrivals after 24 hours and again after seven days when assessing recurring noise. These are follow-up comparisons. Use a later relevant refresh when a low-volume publisher has no new posts.
4. Count removed unwanted items, retained useful items, newly missed useful items and uncertain cases separately. Account for expiry, feed turnover, changed URLs and deduplication. A lower post count alone does not prove an improvement.
5. Record what was observed, what remains uncertain and whether to close, monitor or reopen the issue. Preserve the date and public examples so a later editor can reproduce the decision.

### Recover from a bad change

```mermaid
flowchart TD
    A["Unexpected result after release"] --> B{"Did the service load the change?"}
    B -->|No| C["Check files, schema, image and inventory"]
    B -->|Yes| D{"Fresh evidence available?"}
    D -->|No| E["Check refresh, retry delay and expiry"]
    D -->|Yes| F{"Did a useful case regress?"}
    F -->|Yes| G["Narrow or revert the affected change"]
    F -->|No| H["Document the result and monitor"]
    G --> I["Retest and deliver corrected files"]
    C --> I
    I --> J["Verify both examples again"]
```

| Failure | Recovery |
| --- | --- |
| Worker rejects an edit or fails to start | Read the filename and validation error. Check for duplicate pins, blocked endpoints, unknown catalog URLs, invalid patterns or missing files. Restore the last valid set or correct the references, validate and retry. |
| Useful articles vanish | Compare the pre-change sample, undo the narrowest faulty rule and test an example that must survive. Allow a fresh parse when the prior rule discarded entries before caching. |
| A pin breaks a shared feed | Restore the last verified mapping or resume eligible discovery. Check sibling listings, topic restrictions and endpoint blocks. A new mapping may need a successful download before articles return. |
| A URL move or removal breaks bookmarks, study guides or navigation | Restore a consistent set of listings, redirects and dependent files. Preserve the first addition date. Rebuild and check both the old route and current destination. |
| A restored rule appears to have no effect | Confirm the active deployment, refresh and retention window. Lost upstream entries may have rotated out. Avoid resetting storage or fabricating publication dates. |
| An incorrect post has already reached a subscriber | Correct the public selection and assess downstream impact separately. A saved browser copy, an event already processed by [Connections](rss-connections.md#inside-the-delivery-queue) or a message sent to [Discord](discord.md) or [Telegram](telegram.md) can outlive the current reader entry. Avoid promising recall or automatic redelivery. |

Keep the last known working configuration and persistent worker history available. If the database schema changed, check worker compatibility before rolling back an image. Close the loop with a public summary that omits sensitive details and clearly identifies any remaining work.
