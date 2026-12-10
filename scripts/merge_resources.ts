import { readCatalog, resourceRoot } from '../data/catalog'
import { validateFile, validateSummaries } from './catalog-validation'
import { readOptions } from './cli-options'

const { flags, positionals } = readOptions([], ['--dry-run'])
const dryRun = flags.has('--dry-run')
if (positionals.length !== 1)
  throw new Error('Usage: bun run merge:resources [--dry-run] <additions.json>')
const [input] = positionals
const additions = await Bun.file(input).json()
if (!additions || typeof additions !== 'object' || Array.isArray(additions))
  throw new Error('Expected a JSON object keyed by category/topic in ' + input)

type CatalogTopic = Awaited<ReturnType<typeof readCatalog>>[number]['subcategories'][number]
type MergeTarget = { data: Omit<CatalogTopic, 'id'>; path: string }
const topics = new Map<string, MergeTarget>()
for (const category of await readCatalog(validateFile)) {
  for (const { id, ...data } of category.subcategories) {
    topics.set(category.id + '/' + id, {
      data,
      path: `${resourceRoot}/${category.id}/topics/${id}.json`
    })
  }
}

let added = 0
let skipped = 0
const changed = new Set<MergeTarget>()
for (const [key, rows] of Object.entries(additions)) {
  // Old imports used bare topic IDs. Accept those only when unambiguous.
  const matches = [...topics.keys()].filter((path) => path === key || path.endsWith('/' + key))
  if (matches.length !== 1 || !Array.isArray(rows))
    throw new Error('Expected a unique category/topic key and array for ' + key)
  if (!rows.length) continue
  validateFile('topic', { name: key, resources: rows }, input + ' (' + key + ')')
  const topic = topics.get(matches[0])!
  const urls = new Set(topic.data.resources.map((r) => r.url.replace(/\/$/, '')))
  for (const row of rows as CatalogTopic['resources']) {
    const url = row.url.replace(/\/$/, '')
    if (urls.has(url)) {
      skipped++
      continue
    }
    urls.add(url)
    topic.data.resources.push(row)
    changed.add(topic)
    added++
  }
}

// Check the resulting catalog across all topics before writing the first file.
validateSummaries([...topics.values()].flatMap(({ data }) => data.resources))
if (!dryRun) {
  for (const { data, path } of changed) await Bun.write(path, JSON.stringify(data, null, 2) + '\n')
}
const action = dryRun ? 'Would merge' : 'Merged'
console.log(`${action} ${added} new resources, skipped ${skipped} duplicates.`)
