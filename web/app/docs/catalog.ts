import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

export const description =
  'Connect your RSS reader, search with AI agents and explore how CSBuddy builds and maintains its catalog.'
const summaries = new Map([
  [
    'discord',
    'Add CSBuddy to Discord and choose articles, resources and Most Read reports for each channel.'
  ],
  [
    'rss-connections',
    'Build a personal feed or send new articles to your apps with scheduled webhooks.'
  ],
  [
    'agent-access',
    'Give an AI agent access to the archive, try example prompts and connect search tools.'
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
