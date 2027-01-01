import { policies, policyNames } from './editorial/policies'
import publications from '../../data/catalog-settings/publications.json'
import { all, categories, pages } from './catalog'
import { origin, resourcePath, siteName, sponsorPath } from './shared'
import { priceLabels } from '../../data/pricing.json'

export type SocialCard = {
  title: string
  label: string
  description: string
  category?: string
  footer: string
  badge: string
  host?: string
}

export const cards = new Map<string, SocialCard>()
const files = new Map<string, string>()

function register(path: string, card: SocialCard) {
  // Version the design and card content so each change gets a fresh share URL.
  const id = Bun.SHA256.hash(JSON.stringify([4, path, card]), 'hex').slice(0, 24) + '.png'
  cards.set(id, card)
  files.set(path, id)
}

for (const [path, { collection: c, page, window }] of pages) {
  const category = categories.find((item) => item.id === c.category)
  const count = c.rows.length
  const pageCount = window.pageCount
  const home = c.base === '/'
  let label = c.topic ? category!.label : 'Category'
  let description = c.description
  let footer = count + (count === 1 ? ' resource' : ' resources')
  let badge = c.topic ? 'Topic' : 'Collection'
  if (home) {
    label = 'All resources'
    description = 'Coding practice, open courses, hands-on labs and research papers.'
    footer += ' / ' + categories.length + ' categories'
  }
  if (c.price) {
    label += ' / ' + priceLabels[c.price]
    badge = priceLabels[c.price]
  }
  if (pageCount > 1) badge = 'Page ' + page + ' of ' + pageCount
  if (page > 1 || c.topic) {
    const start = window.start
    description =
      c.rows
        .slice(start, Math.min(start + 4, window.end))
        .map((row) => row.name)
        .join(' · ') || 'No resources match this filter yet.'
  }
  register(path === '/' ? '/resources' : path, {
    title: home ? 'Computer Science Resources' : c.title,
    label,
    category: c.category,
    description,
    footer,
    badge
  })
}
register('/', {
  title: 'Computer science, all in one place.',
  label: 'CSBuddy',
  description: 'Explore learning resources, follow research and automate your reading list.',
  footer: all.length + ' resources',
  badge: 'Home'
})
register('/analytics', {
  title: 'CSBuddy Analytics',
  label: 'Public statistics',
  description: 'Explore page views, popular resources, RSS articles and feature usage.',
  footer: siteName,
  badge: '90 days'
})
register('/rss', {
  title: 'RSS Feed',
  label: 'Articles & Research',
  description:
    'Recent engineering articles, technical writing and research from across the archive.',
  category: publications.category,
  footer: siteName,
  badge: 'Latest posts'
})
export const apiCard = {
  title: 'CSBuddy Public API Reference',
  label: 'Developer documentation',
  description:
    'Explore the catalog, RSS reader, webhook connections, private feeds, exports and agent protocols.',
  footer: siteName,
  badge: 'OpenAPI'
}
register('/api-reference', apiCard)
register('/docs', {
  title: 'CSBuddy Documentation',
  label: 'Guides',
  description: 'RSS, AI agents, catalog analytics and project maintenance.',
  footer: siteName,
  badge: 'Documentation'
})
register('/docs/rss-connections', {
  title: 'RSS Connections',
  label: 'RSS guide',
  description: 'Filter articles, schedule webhook deliveries and manage your connections.',
  category: publications.category,
  footer: siteName,
  badge: 'Webhooks'
})
register('/about', {
  title: 'About CSBuddy',
  label: 'Inside the archive',
  description:
    'Explore the subject index, learn how resources are cataloged and contribute a link.',
  footer: siteName,
  badge: 'Open source'
})
register('/agents', {
  title: 'Use CSBuddy with AI agents',
  label: 'Agent guide',
  description: 'Connect a client, explore the tools and build a source-backed learning plan.',
  footer: siteName,
  badge: 'WebMCP / MCP'
})
register(sponsorPath, {
  title: 'Sponsor CSBuddy',
  label: 'Sponsorship',
  description:
    'Support the open-source archive and share a course, event or tool with CSBuddy readers.',
  footer: siteName,
  badge: 'GitHub Sponsors'
})
for (const key of policyNames)
  register('/' + key, {
    ...policies[key],
    label: 'Site policies',
    footer: siteName,
    badge: 'CSBuddy'
  })
for (const row of all) {
  const host = new URL(row.url).hostname.replace(/^www\./, '')
  register(resourcePath(row), {
    title: row.name,
    description: row.description,
    label: row.topic,
    category: row.category,
    host,
    footer: host,
    badge: priceLabels[row.price as keyof typeof priceLabels]
  })
}

export function socialImages(path: string, alt: string) {
  const file =
    files.get(path) ??
    (path.startsWith('/docs/')
      ? files.get('/docs')
      : path.startsWith('/notices/')
        ? files.get('/notices')
        : undefined)
  if (!file) throw new Error('No social image for ' + path)
  return [{ url: origin + '/og/' + file, width: 1200, height: 630, type: 'image/png', alt }]
}
