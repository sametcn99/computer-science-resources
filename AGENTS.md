CONTRIBUTING.md

README.md

.github/ISSUE_TEMPLATE/accessibility.yml

.github/ISSUE_TEMPLATE/bug.yml

.github/ISSUE_TEMPLATE/config.yml

.github/ISSUE_TEMPLATE/correction.yml

.github/ISSUE_TEMPLATE/resource.yml

.github/PULL_REQUEST_TEMPLATE.md

## Documentation maintenance

Keep the project documentation current in every change. Review `docs/`, `README.md` and any other affected project documents, including contribution, accessibility and security guides. Update descriptions, commands, examples, links and Mermaid diagrams alongside the code or configuration that changes them. Use the current implementation as the source of truth. Check the documentation before handing off the change.

## Catalog submissions

Follow the [English content](CONTRIBUTING.md#english-content-is-required) and [video rules](CONTRIBUTING.md#video-courses-playlists-and-channels) for individual edits and batch imports. Verify the complete material is in English. File video courses, educational playlists and exclusively educational English channels under the subject’s `video-*` topic. Exclude single videos. For news, entertainment or mixed channels, only an entirely educational English playlist with multiple lessons qualifies.

## Repository layout

- `web/` owns the Next.js app, routes, public assets and web build.
- `worker/` owns RSS ingestion, metadata enrichment, scheduling, and runtime schema writes.
- `shared/` contains code used by both services. It must stay independent of either service's entry points.
- `data/` owns the editorial catalog. `scripts/` contains repository checks and maintenance commands.
- Run the public Bun scripts from the repository root. See [the architecture guide](docs/architecture.md) for build and storage boundaries.

## Web styling

Use Tailwind utility classes in the relevant React component's `className`. Keep complete class names in source, including responsive and state variants. Use static maps for conditional styles. Use the shared `web/tailwind.css` entry for Tailwind configuration, theme tokens and animation keyframes.

## Before committing or pushing

Run `bun run format` from the repository root before every commit and push. Include the resulting Biome formatting changes in the commit.
