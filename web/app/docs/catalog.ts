import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

export const description =
  'Find learning resources, follow publishers and set up deliveries. Explore the API or learn how to maintain CSBuddy.'
const summaries = new Map([
  [
    'reader',
    'Find a blog, save a filtered view and move bookmarks and saved posts to another browser.'
  ],
  [
    'discord',
    'Add CSBuddy to Discord and choose articles, resources and Most Read reports for each channel.'
  ],
  [
    'rss-connections',
    'Build a personal feed or send new articles to your apps with scheduled webhooks.'
  ],
  [
    'telegram',
    'Follow the official channel or operate a publisher with grouped posts and scheduled reports.'
  ],
  [
    'private-connections',
    'Run deliveries on your computer, back up the vault and transfer it to another device.'
  ],
  [
    'agent-access',
    'Give an AI agent access to the archive, try example prompts and connect search tools.'
  ],
  [
    'editorial-workflow',
    'Review submissions, classify blogs and verify catalog changes through publication.'
  ],
  [
    'rss-quality',
    'Report missing or unwanted RSS & Atom posts and review feed selection and article metadata.'
  ],
  [
    'publisher-requests',
    'Handle attribution, excerpt and removal requests and verify the results across channels.'
  ],
  [
    'catalog-analytics',
    'Explore coverage by domain, topic and pricing across the resource catalog.'
  ],
  [
    'architecture',
    'Trace a resource from its source file to the search index, RSS worker and web app.'
  ],
  ['maintenance', 'Update listings, regenerate data, run project checks and deploy CSBuddy.'],
  ['performance', 'Measure navigation, search and API performance on a local production build.']
])
const directory = resolve(process.cwd(), '../docs')
export function documents() {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
  const order = [...summaries.keys()]
  return files
    .filter((file) => file.isFile() && file.name.endsWith('.md'))
    .map((file) => {
      const filePath = resolve(file.parentPath, file.name)
      const slug = filePath.slice(directory.length + 1, -3)
      const markdown = readFileSync(filePath, 'utf8')
      const title = markdown.match(/^# (.+)$/m)?.[1]?.trim() || file.name.slice(0, -3)
      const description = summaries.get(slug) ?? 'Read the CSBuddy guide to ' + title + '.'
      const path = '/docs/' + slug.split('/').map(encodeURIComponent).join('/')
      const rank = order.includes(slug) ? order.indexOf(slug) : order.length
      return { title, description, slug, path, markdown, rank }
    })
    .sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title))
}
export type DocumentEntry = ReturnType<typeof documents>[number]
