# Security policy

## Report a vulnerability privately

Use [GitHub’s private vulnerability report form](https://github.com/sametcn99/computer-science-resources/security/advisories/new) for vulnerabilities in CSBuddy. Keep security details out of public issues, pull requests and discussions.

Include what you can safely share.

- The affected page, endpoint, workflow or commit
- Steps to reproduce the problem with harmless sample data
- What happened, who could be affected and what you expected instead
- Any proposed fix or workaround

Remove tokens, cookies, personal data and private URLs from logs or screenshots. Use a local copy for testing that might disrupt the service or expose someone else’s data.

## Scope and follow-up

The maintained version is the current default branch and its production deployment. Reports can cover catalog rendering, the background worker’s RSS, preview and favicon fetchers, Markdown responses, public search and MCP endpoints, or GitHub and deployment workflows. See the [architecture security boundaries](docs/architecture.md#security-boundaries) for the deployed controls. For a problem involving a catalog entry, identify the archive detail page and affected topic file if known.

The maintainer can ask follow-up questions and coordinate a fix in the private report. Please use that thread to agree on disclosure timing.

For a vulnerability on an external learning platform, contact that platform’s security team. If an archived link now points to harmful content, report the archive entry privately so the maintainer can review it. For ordinary broken links, inaccurate summaries, preview errors and pricing changes, use the [resource correction form](https://github.com/sametcn99/computer-science-resources/issues/new?template=correction.yml).
