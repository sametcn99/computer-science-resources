# Handle a publisher request

Publishers can use [the private copyright contact](https://csbuddy.dev/copyright) without a GitHub account. Explain [discovery and distribution](https://csbuddy.dev/publishers) before recommending an exclusion. Keep correspondence, addresses, proofs, private feed URLs and tokens out of Git, public issues and screenshots.

For [CSBuddyBot](https://csbuddy.dev/bot) traffic reports, check the public URL and timestamp with time zone. Distinguish RSS, Atom and JSON Feed checks from catalog previews. Check [robots.txt rules](https://csbuddy.dev/bot#robots) on each affected host, including redirects. A scheduled check can use rules cached for up to one hour. Check a URL to refresh them sooner. Blocking future downloads does not remove published items. A User-Agent alone cannot establish the origin of a request.

Use [Check a URL](https://csbuddy.dev/bot#check) for a public HTTPS page or feed. The checker recognizes CSBuddy resource links, groups www and bare hostnames for catalog matches, and shows the listed address when the submitted path differs. Permissions always apply to the displayed check URL. The result includes connection status, the most recent successful check when recorded and shortcuts to public configured feeds. The activity panel separates seven-day request totals from current source coverage. A shared feed can affect multiple sources. Each distinct source counts once. Coverage changes when saved rules expire or refresh, and excludes redirects and preview requests. Compare the winning path rule with the RSS and preview preferences. Test each host and path separately. The checker refreshes the worker’s robots.txt policy for known hosts. When a single source matches, it also checks its connected feed, including feeds on a separate host. Same-host checks share results for one minute. Failed checks leave the previous policy intact. Only successful publisher responses can change rules. When permitted, the checker reads the page or feed and looks for RSS, Atom and JSON Feed links in HTML and HTTP headers. It checks up to eight distinct candidates on the same registrable domain. If none are advertised, it may check an archive and common feed paths. The checker also follows one level of subscription pages and lists them separately. Each feed has a separate access decision and XML or JSON verification result. A blocked link can be listed without downloading it. A partial search or an empty result does not rule out other feeds. For an unlisted page with permitted discovery, confirm that the URL meets the [new community submission rules](../CONTRIBUTING.md#new-community-submissions) before opening the collection form with a selected verified feed. Check the collection URL if you started on a single article.

## Verify CSBuddyBot requests

Use [the local browser verifier](https://csbuddy.dev/bot#verify) for a recent public GET. It never needs a cookie, authentication token or private URL. For server automation see the [fixed-profile verifier](../shared/bot-signature.ts) and [tests](../worker/tests/check-signatures.ts).

1. Fetch only [the trusted JWKS](https://csbuddy.dev/bot/keys.json) over HTTPS. Reject missing keys or an unknown key ID. The key ID is the SHA-256 JWK thumbprint. Never dereference request-supplied key URLs.
2. Require a bodyless HTTPS GET, the exact [User-Agent](../shared/crawler.ts) and the `csbuddy` label. Use the original public URL, including the exact encoded path and query before proxy rewrites. Validate [RFC 9421](https://www.rfc-editor.org/rfc/rfc9421.html) with Ed25519 and covered components `"@method" "@target-uri" "user-agent"` in this order. The signed parameters are `created`, `expires`, `nonce`, `keyid` and `alg`. Retain the exact serialized signature parameters.
3. Reject signatures more than five seconds in the future, expired signatures and lifetimes other than 120 seconds. After cryptographic verification atomically claim the key ID and nonce in a shared store through expiry. Reject duplicates. The browser only tracks repetitions in the current page. Never treat the signature as permission to access restricted content.

## Self-service preferences

The [rule builder](https://csbuddy.dev/bot#preferences) runs in the browser. Publishers publish the result themselves at the HTTPS root of each host they control. Preserve path restrictions, including any wildcard restrictions that still apply when creating a specific group. We do not accept unverified remote edits. Replacing a rule takes effect at the next successful rules fetch.

- `CSBuddy-RSS: no` stops RSS, Atom and JSON Feed discovery and feed downloads on that hostname.
- `CSBuddy-Previews: no` stops previews and icon requests there.
- `CSBuddy-Excerpts: no` adds an exact-host links-only restriction to the publication policy. Existing exclusions remain in force. Previously delivered copies are outside the worker’s control. Restoring excerpts requires a fresh feed response.
- `Crawl-delay: 10` requests at least ten seconds between request starts. The longest delay in matching groups wins.

These CSBuddy extensions only restrict access. They do not grant permissions, delete catalog entries or replace removal requests. Use the private contact for shared hosting, third-party feeds, attribution and removals.

## Triage a request

1. Monitor the project mailbox for the `+csbuddy-copyright` tag and the publisher request subject. Check spam and ordinary mail too. Record receipt time and the requested scope privately. Review urgent notices on receipt. Escalate uncertain ownership, deadlines or disputed claims promptly.
2. Match the public original URL, the CSBuddy detail URL, source page, feed and any official channel message. Ask for the minimum evidence needed to establish authority. A reply from the publishing domain or a public contact listed there may help.
3. Separate an attribution correction, an excerpt restriction, a single article, an entire publisher and the catalog itself. Identify affected aliases and unaffected examples. Never block a whole shared host for one author. When needed, pause delivery services while reviewing and applying an urgent change. An in-flight network request cannot be recalled.
4. Record the action, time, affected channels, remaining external copies and follow-up privately. Reply with the result and a way to contest it. Send a correction or restoration through the same review.

## Choose a control

| Requested change | Action |
| --- | --- |
| Correct publisher or article metadata | Follow [RSS & Atom quality](rss-quality.md) and verify the next refresh. Check feed-supplied bylines separately. |
| Limit excerpts or keep them on the website | Set the exact publisher hosts in [rights.json](../data/rss/rights.json). See [modes and validation](../data/rss/README.md#publisher-rights). |
| Stop a particular feed or catalog page | Use [source rules](../data/rss/README.md#change-one-source). Check for other pages sharing the feed. Remove affected historical posts separately. |
| Suppress a public article or an entire publisher immediately | Run the worker command below against the correct volume. |
| Remove the catalog listing as well | Follow [the editorial workflow](editorial-workflow.md) and rebuild. Review catalog previews, icons and resource announcements separately. |

## Remove RSS articles

Use the same worker release, inventory, RSS settings and storage as the running instance. Make a consistent backup before a schema upgrade. Use the original public article URL from the feed, without credentials or signed parameters. Never supply a personal feed link. The default is read-only. Counts of indexed versions, events and feed entries can overlap.

```sh
bun run rss:remove --article https://example.org/post --dry-run
bun run rss:remove --article https://example.org/post --apply
bun run rss:remove --publisher blog.example.org --dry-run
bun run rss:remove --publisher blog.example.org --apply
```

For Compose, use the compiled command in the worker. For example, preview a single article with this command and replace `--dry-run` with `--apply` after checking the scope.

```sh
docker compose exec worker bun rss-remove.js --article https://example.org/post --dry-run
```

A publisher selector matches an exact hostname. Check www, subdomain, feed and article host variants independently. An article selector ignores fragments, common referral fields and a trailing slash on paths without a query. A valid selector can suppress future matches even if the current count is zero. The worker stores SHA-256 fingerprints in `rss_removals` until explicitly removed. Treat them as linkable identifiers. Backups and restored volumes may contain earlier data. Reapply restrictions before bringing a restored instance online.

## Verify across channels

- Inspect the current Start brief and both trend windows. Verify the removed item is absent from topic evidence on a fresh request. Check the reviewed learning references separately if a catalog page is affected. The offline Start bundle excludes live publisher evidence. Previously saved local references remain under reader control.
- Confirm that a second dry run finds no matching events, indexed articles or feed entries. Confirm that unrelated posts still work. Inspect the reader, detail link, [RSS sitemap](maintenance.md#rss-search-visibility), related posts, Most Read, public export, event API and any affected personal feed. Check every sitemap part for the withdrawn ID. Check the article in advanced search, `/start`, the publisher calendar and expanded story copies. Verify that the new publication drops withdrawn memberships and clears restricted text from the facet and phrase indexes. Local queues and saved links can remain on readers’ devices. Outside search engines can take time to update. Resource announcements have a separate lifecycle.
- Check that the refreshed publication invalidated the old cursor and that the app cleared orphan counters on its next minute sweep. Purge any independently configured CDN caches and verify the public origin. A saved copy in a browser is outside the worker.
- If possible, drain unrelated legacy webhook jobs before applying a restriction. The sender cancels older rendered jobs without article references because it cannot verify their contents. Resume updated delivery services. Each reads the policy before dispatch. Check worker logs, queue state, failed retries and mixed digests. Allow the updated Private client to refresh while online. Older clients and disconnected devices may retain independent copies.
- Check [Discord subscriptions](discord.md) separately. The bot rereads pending event references before delivery. Inspect earlier cards, grouped messages and scheduled reports with an authorized server manager. Removing a subscription leaves previously delivered messages in the channel.
- Review already sent official Telegram messages manually. Use the message link or recorded message IDs, preserve unrelated entries in shared stacks and edit or remove the affected content where possible. Check previously posted digests separately. No command here deletes a remote message. Recipients control copies already delivered elsewhere.
- If a removal was mistaken, verify the original selector and authority before lifting the matching suppression. Keep a rollback copy. A later refresh can recover only content still offered by the publisher. Never replay historical notifications to compensate.

## Publisher terms reviewed

On 13 December 2026 we reviewed the [DEV Community general terms](https://dev.to/terms) and [The New Stack general terms](https://thenewstack.io/terms-of-use/). DEV describes personal, noncommercial use with public display restrictions. The New Stack discusses limited use of extracts under fair use. Neither review established a blanket license for automated syndication. Check the applicable feed terms, original author and specific rights before relying on either general page. Preserve current excerpt behavior unless an editor applies a restriction. An enabled setting records a product decision and does not certify permission.
