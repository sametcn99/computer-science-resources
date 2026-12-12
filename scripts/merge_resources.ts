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
  throw new Error(
    'Expected a JSON object keyed by category/topic or category/topic/subtopic in ' + input
  )

type CatalogTopic = Awaited<ReturnType<typeof readCatalog>>[number]['subcategories'][number]
type MergeTarget = {
  data: Omit<CatalogTopic, 'id' | 'subtopics'>
  path: string
  groupUrls?: Set<string>
}
const topics = new Map<string, MergeTarget>()
for (const category of await readCatalog(validateFile)) {
  for (const { subtopics, ...topic } of category.subcategories) {
    const groupUrls = subtopics
      ? new Set(topic.resources.map((r) => r.url.replace(/\/$/, '')))
      : undefined
    for (const { id, ...data } of subtopics ?? [topic]) {
      const target = subtopics ? topic.id + '/' + id : id
      topics.set(category.id + '/' + target, {
        data,
        path: resourceRoot + '/' + category.id + '/topics/' + target + '.json',
        groupUrls
      })
    }
  }
}

let added = 0
let skipped = 0
const changed = new Set<MergeTarget>()
for (const [key, rows] of Object.entries(additions)) {
  // Old imports used bare topic IDs. Accept those only when unambiguous.
  const matches = [...topics.keys()].filter(
    (path) =>
      path === key ||
      (!key.includes('/') && path.split('/').length === 2 && path.endsWith('/' + key))
  )
  if (matches.length !== 1 || !Array.isArray(rows))
    throw new Error(
      'Expected a unique category/topic or category/topic/subtopic key and array for ' + key
    )
  if (!rows.length) continue
  const topic = topics.get(matches[0])!
  validateFile('topic', { name: key, resources: rows }, topic.path)
  const urls = new Set(topic.data.resources.map((r) => r.url.replace(/\/$/, '')))
  for (const row of rows as CatalogTopic['resources']) {
    const url = row.url.replace(/\/$/, '')
    if (urls.has(url)) {
      skipped++
      continue
    }
    if (topic.groupUrls?.has(url)) throw Error('URL already listed in another subtopic: ' + url)
    topic.groupUrls?.add(url)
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
