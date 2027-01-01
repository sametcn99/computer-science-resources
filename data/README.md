# Editorial catalog

[catalog.ts](catalog.ts) reads versioned categories, topics and resources from [resources/](resources/). The [worker](../worker/README.md) stores fetched articles, previews and rankings separately in SQLite.

Follow the [editorial workflow](../docs/editorial-workflow.md) to review a candidate, edit a listing, maintain its links and check the resulting RSS behavior.

## Configure sources

- [RSS quality reports](../docs/rss-quality.md) explain how to choose an issue form and verify an editorial change.
- [RSS settings](rss/README.md) control feed selection, publisher names, filters, article cleanup, reader views and Connections recipes.
- [Resource moves](resource-moves.json) keep detail redirects, saved links and announcement history consistent.
- [Independent publishers](catalog-settings/independent.json) is a deliberately partial list of reviewed Personal Blogs catalog URLs on author-controlled sites. Keep shared platform profiles out of this list. It narrows `is:independent` without changing the broader `source:personal-blog` classification.
- [Catalog settings](catalog-settings/) control [editorial priority](catalog-settings/editorial-priority.json), the preferred publication category, shared ranking hosts, brand names, preview rules, video platforms, study guides, [publisher reading links](catalog-settings/reading.json) and learning formats. Rebuild the affected web or worker image after editing these files.

Use [study guides](catalog-settings/study-guides.json) for a first-page practice sequence. Set `searchTitle` on the topic to describe the whole collection, including later pages.

[Resource attributes](catalog-settings/resource-facts.json) are keyed by the exact catalog URL. Account requirements need a dated access check with status `reviewed` in each listing. Use the [editorial guide](../docs/editorial-workflow.md#maintain-search-attributes) for levels, setup, access and other filters.

## Edit a resource

[Personal Blogs](resources/articles-research/topics/personal-blogs/) is a topic group. Its [index](resources/articles-research/topics/personal-blogs/index.json) follows the [group schema](schemas/topic-group.json). The other JSON files are subtopics, each with its own resources. Use the [subject guide](../docs/editorial-workflow.md#classify-a-personal-blog) to place a blog in one file and preserve its URL and original timestamp when moving it.

1. Find the category’s `category.json` and the relevant file under `topics/`. For example, see [Interactive](resources/interactive/category.json) and [Coding Exercises](resources/interactive/topics/coding-exercises.json).
2. Follow the [contribution rules](../CONTRIBUTING.md), including the English-language and video requirements. Preserve `addedBy`, `addedByName` and `issueNumber` across every listing of a URL. Keep the optional [resource review](../docs/editorial-workflow.md#review-product-coverage-in-a-resource) (`productRelated`) and [product feed review](../docs/editorial-workflow.md#review-product-coverage-in-rss) (`productRelatedFeed`) consistent across listings. Check the [topic schema](schemas/topic.json) for resource fields and [pricing.json](pricing.json) for price labels.
3. Run `bun run validate` from the repository root, then `bun run build:catalog` to regenerate the web catalog.

For new categories, see the [category schema](schemas/category.json). Check [paused.json](paused.json) for the original topic and removal reason before restoring an entry.

[Publisher settings](rss/rights.json) control excerpts and redistribution. See [RSS rights](rss/README.md#publisher-rights) for the modes.

## Start learning collection

The catalog editor maintains [topics](start/topics.json), [quizzes](start/quizzes.json), [challenges](start/challenges.json), [papers](start/papers.json), [catalog references](start/resources.json) and [headline aliases](start/trends.json). Keep IDs stable, use original prompts and notes, and set the responsible editorial role and review date on each record. Check the cited publisher, author and year for papers. Keep at least 30 three-step paths, one four-choice quiz per path, four challenges per weekday and 14 paper notes. Reference an eligible catalog URL, its current slug and listing name. The [validator](start/check.ts) runs in `bun run validate`. Run `bun run check:discovery` for rotations, references and publisher diversity.

Check reported links weekly and review the balance of subjects monthly. Replace a removed reference or withdraw its affected path and quiz together, then restore the minimum pool before shipping. New trend aliases need positive and confusing negative headline examples. Retain feed permission, removal and expiry tests. Keep live publisher content out of the offline bundle.
