# Reporting and reviewing RSS & Atom quality issues

Found a problem in the [public RSS & Atom reader](https://csbuddy.dev/rss)? Choose the closest form below. A publisher name and a concrete example are enough to start. You can leave the feed URL and proposed solution to the editor.

For a change that also affects a course, lab, video, topic or saved resource, follow the [editorial workflow](editorial-workflow.md). It explains how catalog updates affect [announcements and feed discovery](editorial-workflow.md#follow-a-resource-into-rss).

For copyright, byline or distribution requests, [contact the maintainer privately](https://csbuddy.dev/copyright). See the [publisher guide](https://csbuddy.dev/publishers) and [operator workflow](publisher-requests.md). Keep private correspondence out of issues.

If an article appears in **All** with filters cleared and disappears only in Following or Saved posts, [report a profile problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=profile.yml). For OPML transfers, [report a backup problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=backup.yml) without attaching the subscription list.

## Choose a report

| What you noticed | GitHub issue form |
| --- | --- |
| A publisher has no feed, posts are late or updates have stopped | [Missing or stale feed](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss.yml) |
| A course gets the whole company blog, posts have the wrong publisher or a better section feed exists | [Source or publisher](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-source.yml) |
| Posts are off topic, promotional, repetitive or in another language, or a filter drops useful posts | [Content filtering](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-content.yml) |
| An article appears twice, has a wrong date or link, or shows a broken title, summary, tag or discussion link | [Article details and duplicates](https://github.com/sametcn99/computer-science-resources/issues/new?template=rss-metadata.yml) |

Use **Source or publisher** to request an RSS & Atom exclusion or restoration. The catalog listing can stay available. To [correct a listing](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml) or [remove it from the catalog](https://github.com/sametcn99/computer-science-resources/issues/new?template=resource-removal.yml), use the separate catalog forms.

If a post is visible in the [reader](reader.md) but missing elsewhere, check the destination before changing the source.

- For personal feeds and webhooks, review [Connections filters and delivery history](rss-connections.md#diagnose-a-missing-delivery).
- For a Discord channel, check [the subscription status](discord.md#troubleshooting-and-removal). On Telegram, look for a [grouped post](telegram.md#queued-articles-by-publisher) that may have been updated in place.
- If the article appears without a summary, check [publisher restrictions](../data/rss/README.md#publisher-rights). An excerpt can appear on the website and be omitted from exports and deliveries.

Use the [site bug form](https://github.com/sametcn99/computer-science-resources/issues/new?template=bug.yml) for a reproducible interface or delivery problem. Keep personal feed URLs, tokens, signed links, webhook addresses and private screenshots out of public reports. Send harmful destinations or security issues through [private reporting](https://github.com/sametcn99/computer-science-resources/security/advisories/new).

## Give an example

1. Open **All**, clear the search and filters, and check the publisher again. The public reader keeps up to 20 dated entries per feed from the last 30 days. Busy feeds can cover a much shorter period.
2. Search [existing issues](https://github.com/sametcn99/computer-science-resources/issues) for the publisher. Add new evidence to a matching report, or open one issue for each separate problem.
3. Include the publisher as displayed, the public article link or title, the publication date if known and when you saw the problem. Publisher links help after CSBuddy post pages expire. For duplicates, identify both copies.
4. Describe what should change. For a filter, include an example that should remain visible if you can find one.

A useful report could read like this.

> The Example Engineering feed showed two coupon listings under `/deals/` on 12 December. One was “Save 20% on hosting”. Please exclude those listings. Keep “Building a discount engine” under `/engineering/`, which explains how the team handles concurrent requests.

## Review a report

Start with the original publisher page and the [public article export](https://csbuddy.dev/rss/posts.json). Compare the article URL, the displayed `source.url` and the readable catalog page. A shared feed can credit a different publisher. The export alone cannot tell you which feed the worker discovered. Check the [configured pins](../data/rss/sources.json) and the [catalog](../data/resources/) separately. Record the observation time, affected examples and any uncertainty.

For a missing post, check its original publication date, section, feed position and the [refresh and retry schedule](maintenance.md#rss-reader). For repeated content, compare the actual articles and publication history. A shared introduction or similar headline alone is weak evidence. For suspected promotions, distinguish sales copy from technical writing by a vendor.

Choose the smallest change supported by the evidence.

| Finding | Editorial action |
| --- | --- |
| The wrong feed supplies a listing | Verify the publisher’s dated public HTTPS feed or topical index. Update the matching entry in [sources.json](../data/rss/sources.json). Remove a stale pin to resume discovery. |
| The feed is right but posts have the wrong source | Adjust the publisher name, URL, topic or path scope in [publishers.json](../data/rss/publishers.json). Check other resources sharing the feed. |
| A section repeatedly contains unrelated posts | Prefer a verified section feed. Otherwise narrow the host, path, category, title or language rule in [filters.json](../data/rss/filters.json). Test a useful article from that publisher too. |
| Multiple URLs identify the same article or a summary contains metadata | Review [normalization.json](../data/rss/normalization.json). Preserve distinct articles and original publication dates. For a dated HTML index, see [source settings](../data/rss/sources.json). |
| No suitable feed exists for a useful resource | Consider `catalogOnly` for that resource after checking alternatives. Reserve `blockedFeeds` for an endpoint that should be detached from every listing. |

For the example above, a possible entry in the `exclude` array would be the following. Check the actual article hostname and path first.

```json
{
  "hosts": ["example.org"],
  "path": "^/deals/"
}
```

This rule matches `https://example.org/deals/hosting`. It preserves `https://example.org/engineering/discount-engine` and articles on other hosts. If the evidence is inconclusive, document what to check on the next refresh before widening a filter.

## Verify the change

Follow the [RSS settings guide](../data/rss/README.md) and keep publisher-specific choices in JSON. Where a rule changes selection or attribution, add a focused regression case for the reported example and a useful article to preserve. See [RSS quality checks](../worker/tests/check-rss-quality.ts) and [reload checks](../worker/tests/check-rss-config.ts).

Run these checks from the repository root.

```sh
bun run validate
bun run check:rss
```

Link the issue in the pull request. Include the rule you changed, before and after results for both examples, and any other sources affected. Identify local results separately from live observations. After rollout, recheck the public reader following a successful refresh. If a useful post disappears, narrow or revert the rule and repeat the checks. See [worker operations](maintenance.md#rss-reader) for reload and deployment behavior.

## Inspecting retained activity

On a publisher resource or a single-source RSS view, open **Publisher activity**. Select the same UTC day as the example. Compare the ungrouped titles with the credited publisher URL, even if two feeds credit the same publisher. This is a count of retained dated articles before personal filters. Today is partial. A blank date can reflect the 20-post feed cap, retention or a refresh failure. Catalog announcements are excluded. For a suspected cross-post, expand **Also published by** and check the evidence and original URLs. Grouping does not change delivery or calendar counts.

## Checking followed publishers

Open Profile → Following. Compare the last successful fetch, if available, with the latest visible article. A quiet blog may be healthy. Check whether a publisher is snoozed, then select **Load earlier posts** to look farther back. A match may be outside the current feed window. Check Settings for title mutes and language preferences, then compare with the unfiltered RSS feed. Following preferences do not affect worker ingestion or delivery.
