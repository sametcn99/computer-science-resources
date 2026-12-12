# Provider research guide

Start with the links for each selected provider. Recheck the documented limits and dependencies when running the skill. These questions guide investigation and do not guarantee that a feature is available. For a newly discovered provider, identify the exact endpoint used by CSBuddy, find its official documentation and add the same kind of focused checks here.

## Telegram

Read the [Bot API sendMessage method](https://core.telegram.org/bots/api#sendmessage), [message entities](https://core.telegram.org/bots/api#messageentity), [response parameters](https://core.telegram.org/bots/api#responseparameters), [bot FAQ](https://core.telegram.org/bots/faq) and [changelog](https://core.telegram.org/bots/api-changelog).

- Check bot permissions, chat addressing, forum topics, reply options, link previews, silent delivery, protected content, inline URL buttons and any newly added message fields. Separate one-way sending from callbacks that require a bot backend.
- Compare text length after formatting with entity offset units. Test emoji before a linked title, combining characters, long digests and conflicting formatting options.
- Confirm custom JSON cannot redirect delivery away from the verified chat or topic. Mock the fixed Bot API endpoint. Check throttling across topics, server retry hints and private recovery behavior.

## Discord

Read [Execute Webhook](https://docs.discord.com/developers/resources/webhook#execute-webhook), [messages and embeds](https://docs.discord.com/developers/resources/message), [components](https://docs.discord.com/developers/components/reference), [polls](https://docs.discord.com/developers/resources/poll) and [rate limits](https://docs.discord.com/developers/topics/rate-limits).

- Compare query parameters and body fields separately. Check response waiting, component support by webhook ownership, thread IDs, new forum posts, media channels and tag IDs. Exercise both verification and article delivery.
- Inspect sender overrides, mention controls, TTS, flags, embed subfields, URL buttons and polls. Verify mutually exclusive component modes and content requirements. Use a title containing an apparent mass mention to test safe defaults.
- Test per-field and combined embed limits, content with the stop link, long button URLs, poll answer constraints, split digest behavior and fractional retry delays.

## Slack

Read [incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/), [Block Kit](https://docs.slack.dev/reference/block-kit/blocks/), [section blocks](https://docs.slack.dev/reference/block-kit/blocks/section-block/), [message formatting](https://docs.slack.dev/messaging/formatting-message-text/) and [rate limits](https://docs.slack.dev/apis/web-api/rate-limits/).

- Verify restrictions on sender and channel overrides. Check parent timestamps, unfurl settings, accessibility fallback text, plain text and mrkdwn escaping. Check interaction acknowledgements before adding buttons.
- Count headers, dividers, images, context and unsubscribe blocks as well as article sections. Test long escaped summaries, thread delivery and pacing for connections sharing a webhook.

## n8n

Read the [Webhook node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/) and follow its current credential and response-mode references.

- Distinguish test and production URLs, supported methods, raw bodies, authentication and response timing. Determine which options the workflow owner configures in n8n.
- Verify Basic, header and signed bearer credentials using dummy values. Check duplicate headers, JSON lists, flat records, form encoding and text. Confirm the verification challenge can be inspected before downstream work begins.

## Make

Read [Webhooks](https://apps.make.com/gateway) and [webhook processing](https://help.make.com/webhooks).

- Check custom webhook authentication, request size, accepted body types, data structure detection, JSON pass-through and queue responses.
- Test the API key header, configurable array key, per-article requests and form values. Explain how to capture an article sample after verification and when the scenario needs an Iterator.

## Zapier

Read [Trigger Zaps from webhooks](https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Zaps-from-webhooks) and follow the current Catch Hook, Catch Raw Hook and throttling guidance.

- Compare top-level arrays, nested collections, flat objects, form fields, raw text and header visibility. Check how each shape affects trigger counts and parsing.
- Use two distinct articles. Verify the expected request count and explain downstream fan-out separately. Check deduplication when records share a delivery ID. Keep recovery and verification events out of downstream actions.

## Gotify

Read [Push messages](https://gotify.net/docs/pushmsg) and [Message extras](https://gotify.net/docs/msgextras).

- Check server base paths, application token placement, title, priority, message format, large images, click URLs and action schemas. Track server, Android and web client support separately.
- Verify application credentials stay out of notification extras. Identify actions initiated by a reader's client and any CORS or permission requirements. Inspect serialized actions without invoking their targets.

## ntfy

Read [Publishing](https://docs.ntfy.sh/publish/) and [release notes](https://docs.ntfy.sh/releases/). Check configuration-dependent limits for self-hosted servers.

- Check topic addressing and authentication, priority, tags, Markdown, Unicode header encoding, title, icon, remote attachments, click targets, action buttons, sequence IDs, scheduling, caching and Firebase delivery.
- Compare header aliases and override precedence. Test multibyte body limits with unsubscribe text, invalid delay and cache combinations, queued header preservation and the absence of generated delivery actions on verification messages.

## Custom HTTP receivers

Use the [CSBuddy connection guide](../../../../docs/rss-connections.md) and the receiver's published contract when supplied. Generic HTTP support has no single vendor feature list.

- Check allowed methods, timeouts, headers, JSON types, placeholder substitution, escaping, URL-encoded forms, raw text and HMAC over the final body.
- Preserve arbitrary supported template fields. Test one article and a batch with missing optional values, punctuation, newlines and non-ASCII text. Ensure a provider switch clears destination-specific credentials and a retry keeps the original delivery identity.
