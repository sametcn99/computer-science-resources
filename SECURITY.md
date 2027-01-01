# Security policy

## Crawler identity

The [crawler verification guide](docs/publisher-requests.md#verify-csbuddybot-requests) describes signed public GETs. The worker stores its Ed25519 private key in an isolated volume. Never include key files or private request data in reports. Report suspected signing key compromise privately and follow [rotation procedures](docs/maintenance.md).

## Report a vulnerability privately

Use [GitHub’s private vulnerability report form](https://github.com/sametcn99/computer-science-resources/security/advisories/new) for vulnerabilities in CSBuddy. Keep security details out of public issues, pull requests and discussions.

Include what you can safely share.

- The affected page, endpoint, workflow or commit
- Steps to reproduce the problem with harmless sample data
- What happened, who could be affected and what you expected instead
- Any proposed fix or workaround

Remove tokens, cookies, personal data, webhook destinations, personal feed URLs and recovery links from logs or screenshots. Use a local copy for testing that might disrupt the service or expose someone else’s data.

## Connection credentials and recovery

Hosted separates database and key volumes. Privileged operators or compromised runtimes can still access credentials. Protect recovery exports as plaintext secrets and store key backups separately from databases. Private uses a separately built [local app](docs/private-connections.md). The sync server sees encrypted content and routing metadata. Report failures of these boundaries privately with synthetic examples.

The [reading list export](docs/reader.md#back-up-saved-items) can reveal reading interests. The separate [Hosted recovery backup](docs/rss-connections.md#restore-a-browser-backup) contains management keys. Exclude both files and Private recovery material from issue attachments.

## Local library

Treat [library exports and recovery files](docs/reader.md#export-a-local-library) as private. Files can include reading history, notes and personal URLs. A SHA-256 checksum detects unintended changes. It does not authenticate the sender or encrypt data. Use a trusted file. Review the preview before replacing local data. Damaged-record downloads may include the original raw data. Never attach them to public issues.

Before saving a personal link, remove session tokens and check the title and path for private information. Check the destination before opening shared article links, which are supplied by the sender.

### Start settings and tools

Treat a Start configuration file as private. It can contain internal URLs, labels, interests and learning progress. Review its preview before applying. Start imports validate the format, section limits, known IDs and HTTP or HTTPS links without credentials. Unsaved tool inputs stay in page memory and short-lived dedicated browser workers. The browser remembers selected settings. Explicit project saves may contain input text, file names and optional binary sources. Project files are unencrypted. Avoid live secrets, inspect imported settings and verify reselected files before running. Deleting a saved project does not remove exported copies. Workers have input limits and a cancellation timer. Decoding a JWT is only an inspection aid. Never rely on it for authentication. Text files are read locally. Treat generated HTML, SQL, table cells and encoded URLs as untrusted text and review before using them in other software. Text results can also be exported as reports. QR images use GIF or SVG. Downloads and clipboard copies remain under operating system control.

The online toolbox sends a public tool ID on first success with a random delivery ID and fixed event and version fields. Reject extra fields at the collector. Keep tool data, filenames, settings and errors out of these requests. The [privacy notice](https://csbuddy.dev/privacy#start) describes the device setting and browser privacy signals.

The [offline kit](web/kit/) deliberately excludes live feed and publisher pages. Remove it in Start under **Customize → Transfer**. The [optional new-tab extension](web/new-tab/) requests no host permissions and uses no remote executable code in its own pages. It opens the public site in a regular tab. Inspect the unpacked package before installation and disable or remove it through the browser.

## Browser agent permissions

WebMCP page tools require confirmation to share public context. Profile writes require a manual save. Treat publisher previews and feed text as untrusted. Enable private tools in Ask AI for one reader visit. Connections WebMCP tools run on the RSS page and use authorized browser sessions. Check the action and target in each confirmation. Keep secrets out of names and prompts. Report unexpected disclosure of private fields, unconfirmed writes or exposure of browser-only tools through public agent endpoints privately.

## Scope and follow-up

The maintained version is the current default branch and its production deployment. Reports can cover catalog rendering, RSS Connections, webhook delivery and private feed access, the background worker’s RSS, preview and favicon fetchers, Markdown responses, public search and MCP endpoints, or GitHub and deployment workflows. See the [architecture security boundaries](docs/architecture.md#security-boundaries) for the deployed controls. For a problem involving a catalog entry, identify the archive detail page and affected topic file if known.

The maintainer can ask follow-up questions and coordinate a fix in the private report. Please use that thread to agree on disclosure timing.

For a vulnerability on an external learning platform, contact that platform’s security team. If an archived link now points to harmful content, report the archive entry privately so the maintainer can review it. For ordinary broken links, inaccurate summaries, preview errors and pricing changes, use the [resource correction form](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml).

## Discord bot

Protect the [Discord publisher](docs/discord.md) token and its private volume. Grant only View Channel, Send Messages and Embed Links. Never include bot tokens, channel IDs or filter settings in public reports. Rotate leaked tokens in the Discord Developer Portal and restart the publisher.

## Official Telegram channel

Keep the [publisher token](docs/telegram.md) in the deployment secret store and grant **Post Messages** for ordinary publishing. The optional [pinned index](docs/telegram.md#pinned-channel-index) also needs **Edit Messages**. Compose passes the token only to the Telegram service. Its private volume holds public article data, channel IDs and delivery state. Restrict write access to that service. Rotate a leaked token through BotFather and redeploy the publisher.

## Copyright contact

Use the [private copyright channel](https://csbuddy.dev/copyright) for publisher requests. Reserve security advisories for vulnerabilities and sensitive safety reports.
