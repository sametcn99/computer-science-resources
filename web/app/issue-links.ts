import { repo } from './shared'

const form = repo + '/issues/new?template='

export const reportLinks = {
  profile: form + 'profile.yml',
  backup: form + 'backup.yml',
  search: form + 'search.yml',
  tool: form + 'tool.yml'
}

// Only use catalog slugs. A self-hosted origin or imported reference may be private.
export function reportLink(slug: string) {
  const params = new URLSearchParams({ problem: 'Broken or outdated link' })
  if (/^[a-z0-9.-]+$/i.test(slug)) params.set('resource', 'https://csbuddy.dev/resource/' + slug)
  return form + 'correction.yml&' + params
}

// The reader supplies public items. Skip ambiguous URLs instead of sending
// credentials, signed links, tracking parameters or fragments to GitHub.
export function reportPost(source: string, example: string) {
  const params = new URLSearchParams({ template: 'rss-content.yml' })
  for (const [key, value] of Object.entries({ source, examples: example })) {
    if (!URL.canParse(value)) continue
    const url = new URL(value)
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      !url.port &&
      /\.[a-z]{2,}$/i.test(url.hostname) &&
      !/\.(?:local|localhost|internal|home|lan)$/i.test(url.hostname)
    )
      params.set(key, url.href)
  }
  return repo + '/issues/new?' + params
}
