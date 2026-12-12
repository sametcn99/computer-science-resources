import priority from '../data/catalog-settings/editorial-priority.json'
import moved from '../data/resource-moves.json'
import publications from '../data/catalog-settings/publications.json'
import guides from '../data/catalog-settings/study-guides.json'
import { validateRssFiles } from '../data/rss-schemas'
import { readRules, validateSources } from '../data/rss-config'
import { topicLabel } from '../shared/rss/posts'
import { resourceTimestamp } from '../shared/resources'
import { readCatalog } from '../data/catalog'
import { validateFile, validateSummaries } from './catalog-validation'

const categories = await readCatalog(validateFile)
const topics = categories.flatMap((c) => c.subcategories)
const entries = topics.flatMap((t) => t.resources)
const summaries = validateSummaries(entries)
if (!Array.isArray(priority) || new Set(priority).size !== priority.length)
  throw Error('Expected a list of unique URLs in editorial-priority.json')
for (const url of priority) {
  if (!summaries.has(url)) throw Error('Unknown editorial priority URL ' + url)
}
if (!categories.some((c) => c.id === publications.category))
  throw Error('Unknown publication category')
for (const [path, guide] of Object.entries(guides)) {
  for (const step of guide.steps) {
    if (step.length !== 2 || !summaries.has(step[0]) || !step[1].trim())
      throw Error('Invalid guide step in ' + path)
  }
}
const rules = readRules()!
validateSources(
  rules,
  topics.flatMap((t) => t.resources.map(({ url }) => ({ url, topic: t.name })))
)
validateRssFiles(
  new Set(
    topics.flatMap((t) => [
      t.name,
      ...(t.subtopics ?? []).map((s) => topicLabel({ topic: t.name, subtopic: s.name }))
    ])
  ),
  summaries
)
console.log('Validated RSS rules for', rules.pins.size, 'pinned feeds.')
console.log(
  `Validated ${categories.length} categories, ${topics.length} topics and ${entries.length} entries (${summaries.size} distinct URLs).`
)

if (
  new Set(moved.map((row) => row.previous)).size !== moved.length ||
  new Set(moved.map((row) => row.fromSlug)).size !== moved.length
)
  throw Error('Duplicate resource redirect')
for (const { previous, current } of moved) {
  if (summaries.has(previous) || !summaries.has(current))
    throw Error('Invalid resource move ' + previous)
}
for (const { entry } of await Bun.file('data/paused.json').json()) {
  resourceTimestamp(entry)
  if (summaries.has(entry.url)) throw Error('Paused resource still active ' + entry.url)
}
