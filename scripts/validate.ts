import { checkStart } from '../data/start/check'
import facts from '../data/catalog-settings/resource-facts.json'
import independent from '../data/catalog-settings/independent.json'
import sharedHosts from '../data/catalog-settings/shared-hosts.json'
import reading from '../data/catalog-settings/reading.json'
import priority from '../data/catalog-settings/editorial-priority.json'
import moved from '../data/resource-moves.json'
import publications from '../data/catalog-settings/publications.json'
import guides from '../data/catalog-settings/study-guides.json'
import { validateRssFiles } from '../data/rss-schemas'
import { readRules, validateSources } from '../data/rss-config'
import { topicLabel } from '../shared/rss/posts'
import { resourceTimestamp } from '../shared/resources'
import { readCatalog } from '../data/catalog'
import {
  editorialWarnings,
  validateFacts,
  validateFile,
  validateMoves,
  validateSummaries
} from './catalog-validation'

const categories = await readCatalog(validateFile)
const topics = categories.flatMap((c) => c.subcategories)
const entries = topics.flatMap((t) => t.resources)
checkStart(entries)
const summaries = validateSummaries(entries)
const personalBlogs = new Set(
  topics
    .filter((topic) => topic.id === 'personal-blogs')
    .flatMap((t) => t.resources.map((r) => r.url))
)
if (new Set(independent).size !== independent.length) throw Error('Repeated independent publisher')
for (const url of independent) {
  const host = new URL(url).hostname
  if (
    !personalBlogs.has(url) ||
    sharedHosts.some((platform) => host === platform || host.endsWith('.' + platform))
  )
    throw Error('Check the independent publisher classification for ' + url)
}
validateFacts(facts, new Map(entries.map(({ url, accessCheck }) => [url, accessCheck])))
for (const [url, articles] of Object.entries(reading)) {
  if (!summaries.has(url) || !articles.length) throw Error('Unknown reading source ' + url)
  const seen = new Set<string>()
  for (const article of articles) {
    const target = new URL(article.url)
    if (
      !article.title.trim() ||
      target.protocol !== 'https:' ||
      target.username ||
      target.password ||
      target.hostname !== new URL(url).hostname ||
      target.href === new URL(url).href ||
      seen.has(target.href)
    )
      throw Error('Invalid publisher article for ' + url)
    seen.add(target.href)
  }
}
const warnings = editorialWarnings(entries)
if (
  warnings.repeated.length ||
  warnings.claims.length ||
  warnings.templates.length ||
  warnings.repeatedTitles.length
)
  console.warn(
    'Editorial review recommended for',
    warnings.templates.flat().length,
    'URLs sharing a summary template,',
    warnings.repeatedTitles.length,
    'URLs with repeated quoted titles,',
    warnings.repeated.length,
    'repeated sentences and',
    warnings.claims.length,
    'URLs with time-sensitive or comparative claims. Use --review to export candidates.'
  )
if (Bun.argv.includes('--review')) {
  await Bun.write('.performance/seo/editorial-review.json', JSON.stringify(warnings, null, 2))
}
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

validateMoves(moved, summaries)
for (const { entry } of await Bun.file('data/paused.json').json()) {
  resourceTimestamp(entry)
  if (summaries.has(entry.url)) throw Error('Paused resource still active ' + entry.url)
}
