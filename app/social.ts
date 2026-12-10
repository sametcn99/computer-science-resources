import { createHash } from 'node:crypto'
import { all, categories, pages } from './catalog'
import { origin, pageSize, resourcePath } from './shared'
import { priceLabels } from '../data/pricing.json'

export type SocialCard = {
  title: string
  label: string
  description: string
  category?: string
  footer: string
  badge: string
  host?: string
  icon?: string
  saved?: boolean
}

export const cards = new Map<string, SocialCard>()
const files = new Map<string, string>()

function register(path: string, card: SocialCard) {
  // Version rendered content so a changed title, count or favicon gets a fresh share URL.
  const id =
    createHash('sha256')
      .update(JSON.stringify([1, path, card]))
      .digest('hex')
      .slice(0, 24) + '.png'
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
    footer = 'CS Resources'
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
  footer: 'CS Resources',
  badge: 'Latest posts'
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
    badge: priceLabels[row.price as keyof typeof priceLabels],
    icon: row.icon
  })
}

export function socialImages(path: string, alt: string) {
  const file = files.get(path)
  if (!file) throw new Error('No social image for ' + path)
  return [{ url: origin + '/og/' + file, width: 1200, height: 630, type: 'image/png', alt }]
}
