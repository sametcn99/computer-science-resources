import { expect } from 'bun:test'
import Ajv2020 from 'ajv/dist/2020'
import type { Schema } from '../web/app/openapi.json/models'

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const externalOrigin = 'https://reader.example'
const spec = await (await fetch(new URL('/openapi.json', base))).json()
const ajv = new Ajv2020({ strict: false, validateFormats: false })
const ids = new Set<string>()
type Operation = {
  operationId: string
  requestBody?: { content: Record<string, { schema: Schema; example?: unknown }> }
}
for (const item of Object.values(spec.paths) as Record<string, Operation>[]) {
  for (const op of Object.values(item)) {
    expect(ids.has(op.operationId), op.operationId).toBeFalse()
    expect(op.operationId).toBeTruthy()
    ids.add(op.operationId)
    const body = op.requestBody?.content['application/json']
    if (body?.example !== undefined) {
      const validate = ajv.compile({ components: spec.components, ...body.schema })
      expect(
        validate(body.example),
        op.operationId + ' ' + ajv.errorsText(validate.errors)
      ).toBeTrue()
    }
  }
}
async function read(
  template: string,
  url = template,
  status = 200,
  cors = true,
  media = 'application/json'
) {
  const response = await fetch(new URL(url, base), { headers: { Origin: externalOrigin } })
  expect(response.status, url).toBe(status)
  if (cors) expect(response.headers.get('access-control-allow-origin'), url).toBe('*')
  const data = await response.json()
  const schema: Schema = spec.paths[template].get.responses[status].content[media].schema
  const validate = ajv.compile({ components: spec.components, ...schema })
  const valid = validate(data)
  expect(valid, url + ' ' + ajv.errorsText(validate.errors)).toBeTruthy()
  return data
}

const summary = await read('/api/analytics/summary', undefined, 200, false)
expect(summary.daily.reduce((sum: number, r: { views: number }) => sum + r.views, 0)).toBe(
  summary.views
)
expect(spec.paths['/api/metrics'].post.responses['503']).toBeDefined()
await read('/bot/keys.json', undefined, 200, false, 'application/jwk-set+json')
await read('/bot/status.json', undefined, 200, false)
await read('/profile/index.json', undefined, 200, false)
await read('/profile/library.json', undefined, 200, false)
const firstWindow = await read('/profile/posts.json', undefined, 200, false)
if (firstWindow.next !== null) {
  const older = await read(
    '/profile/posts.json',
    '/profile/posts.json?' +
      new URLSearchParams({ after: String(firstWindow.next), version: firstWindow.version }),
    200,
    false
  )
  const ids = new Set(firstWindow.rows.map((p: { url: string }) => p.url))
  expect(older.rows.every((p: { url: string }) => !ids.has(p.url))).toBeTrue()
}
await read('/collection-search.json', '/collection-search.json?mode=facets', 200, false)
for (const [query, status] of [
  ['after=-1', 400],
  ['version=expired', 409]
] as const)
  expect((await fetch(new URL('/profile/posts.json?' + query, base))).status).toBe(status)

for (const path of ['/api/v1/resources', '/api/v1/rss/posts', '/api/v1/rss/sources']) {
  const parameter = spec.paths[path].get.parameters.find(
    (p: { name: string }) => p.name === 'query'
  )
  expect(parameter.description).toContain('Trim')
  const validate = ajv.compile(parameter.schema)
  for (const query of [
    ' ',
    '😀'.repeat(101),
    'a'.repeat(199) + '😀',
    ' ' + 'a'.repeat(200),
    'a'.repeat(200) + ' ',
    'a'.repeat(201)
  ]) {
    const response = await fetch(new URL(path + '?' + new URLSearchParams({ query }), base))
    expect(response.status, path).toBe(validate(query.trim()) ? 200 : 400)
    await response.arrayBuffer()
  }
}

for (const path of ['/llms-full.txt', '/api/llms-full.txt']) {
  const options = await fetch(new URL(path, base), {
    method: 'OPTIONS',
    headers: {
      Origin: externalOrigin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'if-none-match'
    }
  })
  expect(options.ok, path).toBeTrue()
  expect(options.headers.get('access-control-allow-origin')).toBe('*')
  expect(options.headers.get('access-control-allow-headers')).toContain('If-None-Match')
}
for (const path of ['/api-reference/scalar.js', '/llms-full.txt']) {
  const get = (encoding: string, method = 'GET', tag?: string) =>
    fetch(new URL(path, base), {
      method,
      decompress: false,
      headers: { 'Accept-Encoding': encoding, ...(tag ? { 'If-None-Match': tag } : {}) }
    })
  const compressed = await get('br, gzip')
  expect(compressed.status, path).toBe(200)
  expect(compressed.headers.get('vary')?.toLowerCase()).toContain('accept-encoding')
  expect(compressed.headers.get('content-encoding')).toBe('gzip')
  const tag = compressed.headers.get('etag')!
  expect(tag).toBeTruthy()
  const bytes = await compressed.bytes()
  const plain = await get('gzip;q=0, identity')
  expect(plain.headers.get('content-encoding')).toBeNull()
  expect(plain.headers.get('etag')).toBe(tag)
  expect(Bun.SHA256.hash(Bun.gunzipSync(bytes), 'hex')).toBe(
    Bun.SHA256.hash(await plain.bytes(), 'hex')
  )
  const alias = path === '/llms-full.txt' ? '/api/llms-full.txt' : '/api/scalar.js'
  const aliasHead = await fetch(new URL(alias, base), {
    method: 'HEAD',
    headers: { 'Accept-Encoding': 'gzip' }
  })
  expect(aliasHead.status).toBe(200)
  expect(aliasHead.headers.get('etag')).toBe(tag)
  expect(aliasHead.headers.get('content-type')).toBe(compressed.headers.get('content-type'))
  const head = await get('gzip', 'HEAD')
  expect(head.headers.get('content-length')).toBe(String(bytes.length))
  expect(await head.text()).toBe('')
  const unchanged = await get('identity', 'GET', tag)
  expect(unchanged.status).toBe(304)
  expect(await unchanged.text()).toBe('')
  expect((await get('gzip;q=0, identity;q=0')).status).toBe(406)
}
const directory = await read('/api/v1')
expect(directory.submissionPolicy).toContain('two independent examples')
expect(directory.links.submissionGuide).toEndWith('CONTRIBUTING.md#new-community-submissions')
expect(directory.links.submitResource).toEndWith('issues/new?template=resource.yml')
await read('/about/coverage.json', '/about/coverage.json', 200, false)
for (const path of ['/api/v1/categories', '/api/v1/rss/facets', '/api/v1/rss/topics']) {
  expect(spec.paths[path].get.responses[304]).toBeDefined()
  expect(spec.paths[path].get.parameters).toContainEqual(
    expect.objectContaining({ name: 'If-None-Match', in: 'header' })
  )
}
for (const path of ['/rss/posts.json', '/api/rss/posts']) {
  const head = await fetch(new URL(path, base), { method: 'HEAD' })
  expect(head.status, path).toBe(200)
  expect(await head.text()).toBe('')
}
for (const [path, methods] of Object.entries(spec.paths) as [
  string,
  Record<string, { parameters?: { name: string; example?: string }[] }>
][]) {
  if (!path.startsWith('/markdown/')) continue
  const url = path.replace(/\{(\w+)\}/g, (_, key) =>
    String(methods.get.parameters?.find((p) => p.name === key)?.example)
  )
  const response = await fetch(new URL(url, base))
  expect(response.status, url).toBe(200)
  expect(response.headers.get('content-type')).toContain('text/markdown')
}

const categories = await read('/api/v1/categories')
for (const section of categories.categories) {
  for (const topic of section.topics) {
    if (!topic.subtopics) continue
    let count = 0
    for (const child of topic.subtopics) {
      expect(child.path).toBe(topic.path + '/' + child.id)
      const result = await read(
        '/api/v1/resources',
        '/api/v1/resources?collection=' + encodeURIComponent(child.path)
      )
      expect(result.total).toBe(child.count)
      for (const row of result.resources) {
        expect(row.topic).toBe(topic.name)
        expect(row.subtopic).toBe(child.name)
      }
      count += child.count
    }
    expect(count).toBe(topic.count)
  }
}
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
const sql = await read('/api/v1/resources/{slug}', '/api/v1/resources/sqlbolt.com')
expect(sql.exercise.length).toBeGreaterThan(10)
const related = await read('/api/v1/resources/{slug}/related', path + '/related?limit=2')
expect(related.resources.length).toBeLessThanOrEqual(2)
await read('/api/v1/resources/{slug}', '/api/v1/resources/unknown-resource-check', 404)
await read('/api/v1/resources', '/api/v1/resources?page=1&page=2', 400)
await read('/api/v1/resources', '/api/v1/resources?page=oops', 400)
await read('/api/v1/popular', '/api/v1/popular?collection=' + encodeURIComponent(category.path))
await read('/suggestions.json', '/suggestions.json?q=sql')
await read('/preview.json', '/preview.json?slug=' + encodeURIComponent(resource.slug))
await read('/api/v1/sponsors')
const placement = spec.paths['/go/{id}'].get.parameters.find(
  (p: { name: string }) => p.name === 'via'
)
expect(placement.schema.enum).toEqual(['telegram', 'discord', 'detail'])
expect(placement.schema.default).toBeUndefined()
const eventParameters = spec.paths['/api/rss/events'].post.parameters
expect(eventParameters.find((p: { name: string }) => p.name === 'via').schema.enum).toContain(
  'publisher'
)
expect(eventParameters).toContainEqual(
  expect.objectContaining({ name: 'X-Open-Key', in: 'header' })
)
expect(summary.daily.reduce((sum: number, r: { redirects: number }) => sum + r.redirects, 0)).toBe(
  summary.publisherRedirects
)
expect(summary.daily.reduce((sum: number, r: { clicks: number }) => sum + r.clicks, 0)).toBe(
  summary.clicks
)
const mostRead = '/rss/most-read.json'
const rankedParams = spec.paths[mostRead].get.parameters
for (const name of ['source', 'topic', 'since', 'version', 'stack', 'after', 'window', 'q'])
  expect(rankedParams).toContainEqual(expect.objectContaining({ name }))
const ranked = await read(mostRead)
const rankedQuery = new URLSearchParams({
  version: ranked.version,
  since: '2020-01-01T00:00:00.000Z',
  stack: '1',
  window: '7d'
})
await read(mostRead, mostRead + '?' + rankedQuery)
for (const [query, status] of [
  ['window=1h', 400],
  ['since=invalid', 400],
  ['version=expired-test', 409]
] as const) {
  const response = await fetch(new URL(mostRead + '?' + query, base))
  expect(response.status, query).toBe(status)
  expect(await response.text()).toBe('')
}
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

const facets = await read('/api/v1/rss/facets')
expect(facets.topics).toEqual(topics.topics)
expect(facets.platforms).toEqual(topics.platforms)
const dev = topics.platforms.find((p: { name: string }) => p.name === 'DEV.to')
const devPosts = await read('/api/v1/rss/posts', '/api/v1/rss/posts?topics=DEV.to')
expect(devPosts.total).toBe(dev.count)
expect(facets.sources.length).toBe(sources.total)
await read('/api/v1/rss/facets', '/api/v1/rss/facets?version=expired-test', 409)
for (const path of ['/api/v1/categories', '/api/v1/rss/facets', '/api/v1/rss/topics']) {
  const first = await fetch(new URL(path, base))
  const etag = first.headers.get('etag')
  expect(etag).toBeTruthy()
  expect((await fetch(new URL(path, base), { headers: { 'If-None-Match': etag! } })).status).toBe(
    304
  )
}
const expanded = await read('/api/v1/resources/{slug}', path + '?include=related,preview')
expect(expanded.related.slice(0, 2)).toEqual(related.resources)
expect(expanded).toHaveProperty('preview')
const batchUrl = new URL('/api/v1/resources/batch', base)
const pre = await fetch(batchUrl, {
  method: 'OPTIONS',
  headers: { Origin: externalOrigin, 'Access-Control-Request-Method': 'POST' }
})
expect(pre.headers.get('access-control-allow-methods')).toContain('POST')
for (const [slugs, status] of [
  [[detail.slug, 'not-found', detail.slug], 200],
  [[], 400],
  [Array(7).fill(detail.slug), 400],
  [['x'.repeat(8200)], 413]
] as const) {
  const result = await fetch(batchUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: externalOrigin },
    body: JSON.stringify({ slugs })
  })
  expect(result.status).toBe(status)
  expect(result.headers.get('access-control-allow-origin')).toBe('*')
  const data = await result.json()
  const schema =
    spec.paths['/api/v1/resources/batch'].post.responses[status].content['application/json'].schema
  expect(ajv.compile({ components: spec.components, ...schema })(data)).toBeTrue()
  if (status === 200)
    expect(data.results).toEqual([
      detail,
      { slug: 'not-found', error: 'Resource not found.' },
      detail
    ])
}
for (const limit of [0, 25])
  await read('/api/v1/rss/posts', '/api/v1/rss/posts?limit=' + limit, 400)
const small = await read('/api/v1/rss/posts', '/api/v1/rss/posts?limit=5')
expect(small.rows).toEqual(posts.rows.slice(0, 5))
if (small.next) {
  const next = await read(
    '/api/v1/rss/posts',
    '/api/v1/rss/posts?limit=5&version=' + small.version + '&after=' + small.next
  )
  expect(next.rows).toEqual(posts.rows.slice(5, 10))
}

if (posts.total <= 120 && posts.total > 5) {
  const limited: string[] = []
  for (let cursor: number | null = 0; cursor !== null; ) {
    const response = await read(
      '/api/v1/rss/posts',
      '/api/v1/rss/posts?limit=5&version=' + posts.version + (cursor ? '&after=' + cursor : '')
    )
    expect(response.rows.length).toBeLessThanOrEqual(5)
    limited.push(...response.rows.map((post: { url: string }) => post.url))
    if (response.next !== null) expect(response.next).toBeGreaterThan(cursor)
    cursor = response.next
  }
  expect(limited.length).toBe(posts.total)
  expect(new Set(limited).size).toBe(posts.total)
}
