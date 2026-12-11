import { all, categories, pages } from './catalog'
import { origin, pageSize, resourcePath, siteName, sponsorPath } from './shared'
import { priceLabels } from '../../data/pricing.json'

export type SocialCard = {
  title: string
  label: string
  description: string
  category?: string
  footer: string
  badge: string
  host?: string
  saved?: boolean
}

export const cards = new Map<string, SocialCard>()
const files = new Map<string, string>()

function register(path: string, card: SocialCard) {
  // Version the design and card content so each change gets a fresh share URL.
  const id = Bun.SHA256.hash(JSON.stringify([3, path, card]), 'hex').slice(0, 24) + '.png'
  cards.set(id, card)
  files.set(path, id)
}

for (const [path, { collection: c, page }] of pages) {
  const category = categories.find((item) => item.id === c.category)
  const count = c.rows.length
  const pageCount = Math.ceil(count / pageSize)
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
    const start = (page - 1) * pageSize
    description =
      c.rows
        .slice(start, start + 4)
        .map((row) => row.name)
        .join(' · ') || 'No resources match this filter yet.'
  }
  // Bookmarks are private to the browser. Never represent the whole catalog as saved.
  if (c.saved) {
    label = 'Personal library'
    footer = siteName
    badge = 'Bookmarks'
  }
  register(path, {
    title: home ? 'Computer Science Resources' : c.title,
    label,
    category: c.category,
    saved: c.saved,
    description,
    footer,
    badge
  })
}
register('/rss', {
  title: 'RSS Feed',
  label: 'Articles & Research',
  description:
    'Recent engineering articles, technical writing and research from across the archive.',
  category: 'articles-research',
  footer: siteName,
  badge: 'Latest posts'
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
    'Support the open-source archive or feature your project in Resources and the RSS Feed.',
  footer: siteName,
  badge: 'GitHub Sponsors'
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
  const file = files.get(path)
  if (!file) throw new Error('No social image for ' + path)
  return [{ url: origin + '/og/' + file, width: 1200, height: 630, type: 'image/png', alt }]
}
