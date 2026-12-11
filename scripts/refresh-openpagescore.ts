import { rename } from 'node:fs/promises'
import { z } from 'zod'
import { readCatalog } from '../data/catalog'
import { registeredDomain } from '../shared/domains'
import { sourceHost } from '../shared/source-runs'

const item = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    query: z.string(),
    match: z.enum(['exact', 'parent_domain']),
    openpage_score: z.number().min(0).max(100)
  }),
  z.object({ status: z.enum(['not_found', 'invalid']), query: z.string() })
])
const result = z.object({
  release: z.string().regex(/^cc-main-[a-z0-9-]+$/),
  results: z.array(item)
})
const catalog = await readCatalog()
const domains = [
  ...new Set(
    catalog.flatMap((category) =>
      category.subcategories.flatMap((topic) =>
        topic.resources.map(({ url }) => registeredDomain(sourceHost(url)))
      )
    )
  )
].sort()
const scores = new Map<string, number>()
const batchSize = 150
let release: string | undefined
for (let index = 0; index < domains.length; index += batchSize) {
  const batch = domains.slice(index, index + batchSize)
  const params = new URLSearchParams({ domains: batch.join(',') })
  const response = await fetch('https://openpagescore.com/api/v1/bulk?' + params, {
    signal: AbortSignal.timeout(20000)
  })
  if (!response.ok) throw Error('OpenPageScore returned HTTP ' + response.status)
  const data = result.parse(await response.json())
  if (
    (release && data.release !== release) ||
    data.results.length !== batch.length ||
    data.results.some((row, i) => row.query !== batch[i])
  )
    throw Error('Inconsistent OpenPageScore response')
  release = data.release
  for (const row of data.results) {
    if (row.status === 'ok' && row.match === 'exact') scores.set(row.query, row.openpage_score)
  }
  // OpenPageScore allows 30 bulk requests per minute.
  if (index + batchSize < domains.length) await Bun.sleep(2400)
}
if (!release || !scores.size) throw Error('Empty OpenPageScore snapshot')
const path = 'data/openpagescore.json'
const temp = path + '.tmp'
await Bun.write(
  temp,
  JSON.stringify({ release, scores: Object.fromEntries(scores) }, null, 2) + '\n'
)
await rename(temp, path)
console.log('OpenPageScore', release, scores.size + '/' + domains.length, 'domains')
