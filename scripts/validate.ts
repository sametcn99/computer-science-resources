import { resourceTimestamp } from '../shared/resources'
import { readCatalog } from '../data/catalog'
import { validateFile, validateSummaries } from './catalog-validation'

const categories = await readCatalog(validateFile)
const topics = categories.flatMap((c) => c.subcategories)
const entries = topics.flatMap((t) => t.resources)
const summaries = validateSummaries(entries)
console.log(
  `Validated ${categories.length} categories, ${topics.length} topics and ${entries.length} entries (${summaries.size} distinct URLs).`
)

const moved = await Bun.file('shared/resource-moves.json').json()
for (const { previous, current } of moved) {
  if (summaries.has(previous) || !summaries.has(current))
    throw Error('Invalid resource move ' + previous)
}
for (const { entry } of await Bun.file('data/paused.json').json()) {
  resourceTimestamp(entry)
  if (summaries.has(entry.url)) throw Error('Paused resource still active ' + entry.url)
}
for (const url of Object.keys(await Bun.file('data/practice-tasks.json').json())) {
  if (!summaries.has(url)) throw Error('Missing practice resource ' + url)
}
