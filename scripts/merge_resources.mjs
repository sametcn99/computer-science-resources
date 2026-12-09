import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { join } from 'node:path'
import { readCatalog, resourceRoot } from '../data/catalog.ts'
import { validateFile, validateSummaries } from './catalog-validation.mjs'

const { values, positionals } = parseArgs({
  options: { 'dry-run': { type: 'boolean' } },
  allowPositionals: true
})
if (positionals.length !== 1)
  throw new Error('Usage: bun run merge:resources [--dry-run] <additions.json>')
const [input] = positionals
const additions = JSON.parse(readFileSync(input, 'utf8'))
if (!additions || typeof additions !== 'object' || Array.isArray(additions))
  throw new Error('Expected a JSON object keyed by category/topic in ' + input)

const topics = new Map()
for (const category of readCatalog(validateFile)) {
  for (const { id, ...data } of category.subcategories) {
    topics.set(category.id + '/' + id, {
      data,
      path: join(resourceRoot, category.id, 'topics', id + '.json')
    })
  }
}

let added = 0
let skipped = 0
const changed = new Set()
for (const [key, rows] of Object.entries(additions)) {
  // Old imports used bare topic IDs. Accept those only when unambiguous.
  const matches = [...topics.keys()].filter((path) => path === key || path.endsWith('/' + key))
  if (matches.length !== 1 || !Array.isArray(rows))
    throw new Error('Expected a unique category/topic key and array for ' + key)
  if (!rows.length) continue
  validateFile('topic', { name: key, resources: rows }, input + ' (' + key + ')')
  const topic = topics.get(matches[0])
  const urls = new Set(topic.data.resources.map((r) => r.url.replace(/\/$/, '')))
  for (const row of rows) {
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
if (!values['dry-run']) {
  for (const { data, path } of changed) writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}
const action = values['dry-run'] ? 'Would merge' : 'Merged'
console.log(`${action} ${added} new resources, skipped ${skipped} duplicates.`)
