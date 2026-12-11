import { expect } from 'bun:test'
import Ajv2020 from 'ajv/dist/2020'
import type { Schema } from '../web/app/openapi.json/models'

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const externalOrigin = 'https://reader.example'
const spec = await (await fetch(new URL('/openapi.json', base))).json()
const ajv = new Ajv2020({ strict: false, validateFormats: false })
const ids = new Set<string>()
for (const item of Object.values(spec.paths) as Record<string, { operationId: string }>[]) {
  for (const op of Object.values(item)) {
    expect(ids.has(op.operationId), op.operationId).toBeFalse()
    ids.add(op.operationId)
  }
}
async function read(template: string, url = template, status = 200) {
  const response = await fetch(new URL(url, base), { headers: { Origin: externalOrigin } })
  expect(response.status, url).toBe(status)
  expect(response.headers.get('access-control-allow-origin'), url).toBe('*')
  const data = await response.json()
  const schema: Schema =
    spec.paths[template].get.responses[status].content['application/json'].schema
  const validate = ajv.compile({ components: spec.components, ...schema })
  const valid = validate(data)
  expect(valid, url + ' ' + ajv.errorsText(validate.errors)).toBeTruthy()
  return data
}

await read('/api/v1')
const categories = await read('/api/v1/categories')
const category = categories.categories[0]
expect(await read('/api/v1/categories/{category}', '/api/v1/categories/' + category.id)).toEqual(
  category
)
const stats = await read('/api/v1/stats')
expect(stats.resources).toBe(categories.all.count)
expect(stats.byPrice.free + stats.byPrice.freemium + stats.byPrice.paid).toBe(stats.resources)
const page = await read('/api/v1/resources', '/api/v1/resources?query=SQL&price=free')
expect(page.resources.length).toBeGreaterThan(0)
expect(page.resources.every((row: { price: string }) => row.price === 'free')).toBeTrue()
const resource = page.resources[0],
  path = '/api/v1/resources/' + encodeURIComponent(resource.slug)
const detail = await read('/api/v1/resources/{slug}', path)
expect(detail.url).toBe(resource.url)
expect(detail.summary.length).toBeGreaterThan(0)
const related = await read('/api/v1/resources/{slug}/related', path + '/related?limit=2')
expect(related.resources.length).toBeLessThanOrEqual(2)
await read('/api/v1/resources/{slug}', '/api/v1/resources/unknown-resource-check', 404)
await read('/api/v1/resources', '/api/v1/resources?page=1&page=2', 400)
await read('/api/v1/resources', '/api/v1/resources?page=oops', 400)
await read('/api/v1/popular', '/api/v1/popular?collection=' + encodeURIComponent(category.path))
await read('/suggestions.json', '/suggestions.json?q=sql')
await read('/preview.json', '/preview.json?slug=' + encodeURIComponent(resource.slug))
await read('/api/v1/sponsors')
await read('/api/v1/rss/presets')
const publication = await read('/rss/meta.json')
const topics = await read('/api/v1/rss/topics')
expect(topics.version).toBe(publication.version)
expect(topics.topics.reduce((n: number, topic: { count: number }) => n + topic.count, 0)).toBe(
  publication.count
)
const sources = await read('/api/v1/rss/sources')
const posts = await read('/api/v1/rss/posts')
expect(posts.version).toBe(publication.version)
expect(posts.total).toBe(publication.count)
if (posts.rows.length) {
  const first = posts.rows[0]
  const articleUrl = '/api/v1/rss/article?url=' + encodeURIComponent(first.url)
  expect(await read('/api/v1/rss/article', articleUrl + '&version=' + posts.version)).toEqual(first)
  await read('/api/v1/rss/article', articleUrl + '&version=expired-test', 409)
  expect(sources.total).toBeGreaterThan(0)
  const filters = new URLSearchParams({
    sources: first.source.url,
    topics: first.source.topic,
    version: posts.version
  })
  const filtered = await read('/api/v1/rss/posts', '/api/v1/rss/posts?' + filters)
  expect(filtered.rows.length).toBeGreaterThan(0)
  expect(
    filtered.rows.every(
      (p: { source: { url: string; topic: string } }) =>
        p.source.url === first.source.url && p.source.topic === first.source.topic
    )
  ).toBeTrue()
}
if (posts.next !== null) {
  const next = await read(
    '/api/v1/rss/posts',
    '/api/v1/rss/posts?version=' + posts.version + '&after=' + posts.next
  )
  const seen = new Set(posts.rows.map((p: { url: string }) => p.url))
  expect(next.rows.some((p: { url: string }) => seen.has(p.url))).toBeFalse()
}
await read('/api/v1/rss/posts', '/api/v1/rss/posts?after=1', 400)
await read('/api/v1/rss/posts', '/api/v1/rss/posts?version=expired-test', 409)
const preflight = await fetch(new URL('/api/webmcp', base), {
  method: 'OPTIONS',
  headers: {
    Origin: externalOrigin,
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type'
  }
})
expect(preflight.ok).toBeTrue()
expect(preflight.headers.get('access-control-allow-methods')).toContain('POST')
expect(preflight.headers.get('access-control-allow-origin')).toBe('*')
console.log(
  'Verified ' +
    ids.size +
    ' documented operations, JSON response contracts, catalog and RSS navigation, CORS and error responses.'
)
