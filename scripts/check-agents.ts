import { installClient, invokeTool, waitForTools, validateOutput } from './webmcp-browser'
import { expect } from 'bun:test'
import { readCatalog } from '../data/catalog'
import { CallToolResultSchema } from '@modelcontextprotocol/sdk/types.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const categories = await readCatalog()
const rows = categories.flatMap((c) => c.subcategories.flatMap((s) => s.resources))
const urls = new Set(rows.map((r) => new URL(r.url).href))
async function get(path: string, type: string, accept = '*/*') {
  const response = await fetch(new URL(path, base), { headers: { accept } })
  expect(response.status, path).toBe(200)
  expect(response.headers.get('content-type')?.split(';')[0], path).toBe(type)
  return response
}

const html = await get('/', 'text/html', 'text/html, text/markdown;q=0.2')
expect(html.headers.get('vary') ?? '').toMatch(/\bAccept\b/i)
expect(html.headers.get('link') ?? '').toMatch(/rel="api-catalog"/)
const csp = html.headers.get('content-security-policy') ?? ''
for (const rule of [
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "script-src-attr 'none'"
])
  expect(csp).toContain(rule)
expect(html.headers.get('x-content-type-options')).toBe('nosniff')
expect(
  (
    await fetch(new URL('/mcp', base), {
      method: 'POST',
      headers: { Origin: 'https://foreign.example' },
      body: '{}'
    })
  ).status
).toBe(403)
const home = await html.text()
expect(home).toMatch(
  /<form [^>]*toolname="search_resources"[^>]*toolautosubmit=[^>]*tooldescription=/
)
expect(home).toMatch(/name="agent:endpoint"/)
const robots = await (await get('/robots.txt', 'text/plain')).text()
expect(robots).toMatch(/Content-Signal: .*search=yes/)
expect(robots).toMatch(/User-agent: OAI-SearchBot/)
const index = await (await get('/llms.txt', 'text/plain')).text()
expect(index).toContain('two independent examples')
expect(index).toContain('CONTRIBUTING.md#new-community-submissions')
for (const c of categories) expect(index.includes('/resources/' + c.id + ')')).toBeTruthy()
const full = await (await get('/llms-full.txt', 'text/plain')).text()
const listed = [...full.matchAll(/^-.+?\(<([^>]+)>\)/gm)].map((m) => m[1])
expect(new Set(listed)).toStrictEqual(urls)
const detailLinks = Array.from(
  full.matchAll(/\[Details\]\((https?:\/\/[^)]+)\)/g),
  (m) => new URL(m[1]).pathname
)
expect(new Set(detailLinks).size).toBe(listed.length)
const detail = await (await get(detailLinks[0], 'text/markdown', 'text/markdown')).text()
expect(detail.includes('(<' + listed[0] + '>)')).toBeTruthy()
for (const path of ['/', '/resources/' + categories[0].id]) {
  const md = await (await get(path, 'text/markdown', 'text/markdown')).text()
  expect(md.startsWith('---\nagent:')).toBeTruthy()
  expect(md).toMatch(/\(<https?:\/\//)
}
const catalog = await (await get('/.well-known/api-catalog', 'application/linkset+json')).json()
const api = catalog.linkset[0]
const spec = await (
  await get(new URL(api['service-desc'][0].href).pathname, 'application/json')
).json()
const endpoint = new URL(api.anchor).pathname
expect(spec.paths[endpoint].get).toBeTruthy()
expect((await fetch(new URL(endpoint, base))).status).toBe(400)
const sample = rows.findLast((row) => row.url.length <= 200) ?? rows.at(-1)
if (!sample) throw new Error('Expected at least one resource')
const q = sample.url.slice(0, 200)
const search = await get(endpoint + '?q=' + encodeURIComponent(q), 'text/markdown')
expect(search.headers.has('accept-query')).toBeTruthy()
const results = await search.text()
expect(results.includes('<' + new URL(sample.url).href + '>')).toBeTruthy()
const guidePage = await (await get('/agents', 'text/html')).text()
const skillIndex = await (
  await get('/.well-known/agent-skills/index.json', 'application/json')
).json()
for (const skill of skillIndex.skills) {
  const bytes = await (await get(new URL(skill.url).pathname, 'text/markdown')).arrayBuffer()
  if (skill.url.includes('/search-csbuddy/')) {
    const markdown = new TextDecoder().decode(bytes)
    expect(markdown).toContain(index.trim())
    for (const example of [
      'Browser prompt',
      'tools/call parameters',
      '/api/v1/resources?query=SQL',
      '/.well-known/search?q=free%20SQL',
      'A2A-Version: 1.0'
    ]) {
      expect(guidePage).toContain(example)
      expect(markdown).toContain(example)
    }
  }
  expect(skill.digest).toBe('sha256:' + Bun.SHA256.hash(bytes, 'hex'))
}
const ard = await get('/.well-known/ard.json', 'application/json')
expect(ard.headers.get('access-control-allow-origin')).toBe('*')
const manifest = await ard.json()
expect(manifest).toStrictEqual(
  await (await get('/.well-known/ai-catalog.json', 'application/json')).json()
)
const card = await (await get(new URL(manifest.entries[0].url).pathname, 'application/json')).json()
const client = new Client({ name: 'catalog-check', version: '1.0.0' })
try {
  await client.connect(
    new StreamableHTTPClientTransport(new URL(new URL(card.endpoint).pathname, base))
  )
  expect(client.getServerVersion()).toStrictEqual(card.serverInfo)
  const tools = await client.listTools()
  expect(
    tools.tools.some((tool) => tool.name === 'search_resources' && tool.annotations?.readOnlyHint)
  ).toBeTruthy()
  expect(tools.tools.length).toBe(9)
  const detail = await client.callTool({
    name: 'get_resource_details',
    arguments: { slug: 'sqlbolt.com', include: 'related,preview' }
  })
  expect(detail.structuredContent).toHaveProperty('preview')
  expect(detail.structuredContent).toHaveProperty('related.0.slug')
  const compactPage = await client.callTool({
    name: 'browse_collection',
    arguments: { query: 'SQL', view: 'compact' }
  })
  expect(compactPage.structuredContent).toHaveProperty('resources.0.slug')
  expect(compactPage.structuredContent).not.toHaveProperty('resources.0.description')
  const topicTree = await client.callTool({
    name: 'get_rss_facets',
    arguments: { scope: 'topics' }
  })
  expect(topicTree.structuredContent).toHaveProperty('topics')
  expect(topicTree.structuredContent).toHaveProperty('platforms')
  expect(topicTree.structuredContent).not.toHaveProperty('sources')
  const batch = await client.callTool({
    name: 'get_resource_details_batch',
    arguments: { slugs: ['sqlbolt.com', 'missing-check'] }
  })
  expect(batch.structuredContent).toHaveProperty('results.1.error')
  const result = await client.callTool(
    { name: 'search_resources', arguments: { q } },
    CallToolResultSchema
  )
  const [content] = CallToolResultSchema.parse(result).content
  if (!(content?.type === 'text')) throw new Error("Expected content?.type === 'text'")
  expect(content.text).toBe(results.trimEnd())
} finally {
  await client.close()
}
console.log(`Verified agent discovery, Markdown, ${urls.size} links, skill digests and MCP search.`)

const a2aCardResponse = await get('/.well-known/agent-card.json', 'application/json')
expect(a2aCardResponse.headers.get('cache-control')).toContain('max-age=')
expect(a2aCardResponse.headers.get('etag')).toBeTruthy()
const a2aCard = await a2aCardResponse.json()
expect(a2aCard.name).toBe('CSBuddy Search')
expect(a2aCard.version).toMatch(/^\d+\.\d+\.\d+$/)
expect(a2aCard.description).toBeTruthy()
expect(a2aCard.capabilities).toMatchObject({ streaming: false, pushNotifications: false })
expect(a2aCard.skills[0]).toMatchObject({
  id: 'search_resources',
  name: expect.any(String),
  description: expect.any(String)
})
const a2a = a2aCard.supportedInterfaces[0]
expect(a2a.protocolBinding).toBe('JSONRPC')
expect(a2a.protocolVersion).toBe('1.0')
const a2aUrl = new URL(new URL(a2a.url).pathname, base)
const message = { messageId: 'check-search', role: 'ROLE_USER', parts: [{ text: q }] }
const rpc = { jsonrpc: '2.0', id: 'catalog-search', method: 'SendMessage', params: { message } }
async function sendA2a(payload: unknown, version = a2a.protocolVersion) {
  return fetch(a2aUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'A2A-Version': version },
    body: JSON.stringify(payload)
  })
}
const reply = await sendA2a(rpc)
expect(reply.status).toBe(200)
expect(await reply.json()).toMatchObject({
  jsonrpc: '2.0',
  id: rpc.id,
  result: {
    message: {
      messageId: expect.any(String),
      role: 'ROLE_AGENT',
      parts: [{ text: results.trimEnd(), mediaType: 'text/markdown' }]
    }
  }
})
for (const [request, version, code] of [
  [rpc, '0.3', -32009],
  [{ ...rpc, method: 'SendStreamingMessage' }, '1.0', -32004],
  [{ ...rpc, method: 'unknown' }, '1.0', -32601],
  [{ ...rpc, params: { message: { ...message, parts: [{ text: '  ' }] } } }, '1.0', -32602],
  [
    { ...rpc, params: { message: { ...message, parts: [{ url: 'https://example.org/' }] } } },
    '1.0',
    -32005
  ]
] as const) {
  expect(await (await sendA2a(request, version)).json()).toMatchObject({
    id: rpc.id,
    error: { code }
  })
}
expect((await sendA2a({ ...rpc, padding: 'x'.repeat(8192) })).status).toBe(413)
console.log('Verified A2A Agent Card, live catalog search, and protocol error responses.')

async function callWebMcp(tool: string, input: unknown, status = 200) {
  const response = await fetch(new URL('/api/webmcp', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, input })
  })
  expect(response.status, tool).toBe(status)
  const value = await response.json()
  const schema = webMcpTools.find((t: { name: string }) => t.name === tool)?.outputSchema
  if (schema) validateOutput(tool, schema, value)
  return value
}

const webMcpNames = [
  'list_resource_categories',
  'browse_collection',
  'get_resource_details',
  'get_resource_details_batch',
  'find_related_resources',
  'list_rss_sources',
  'get_rss_facets',
  'search_rss_posts'
]
const webMcpTools = await (await get('/api/webmcp', 'application/json')).json()
expect(webMcpTools.map((tool: { name: string }) => tool.name)).toStrictEqual(webMcpNames)
const directory = await callWebMcp('list_resource_categories', {})
expect(directory.all).toStrictEqual({ path: '/', count: urls.size })
expect(directory.categories.map(({ id }: { id: string }) => id)).toStrictEqual(
  categories.map(({ id }) => id)
)
const collection = directory.categories[0].topics[0].path
const browse = await callWebMcp('browse_collection', {
  collection,
  price: 'free',
  sort: 'name_asc'
})
expect(browse.collection).toBe(collection)
expect(browse.resources.length).toBeLessThanOrEqual(24)
expect(browse.resources.length).toBeGreaterThan(0)
for (const resource of browse.resources) expect(resource.price).toBe('free')
const { slug } = browse.resources[0]
const profile = await callWebMcp('get_resource_details', { slug })
expect(profile.path).toBe('/resource/' + slug)
expect(profile.summary.length).toBeGreaterThan(0)
expect(profile.topics.some((topic: { path: string }) => topic.path === collection)).toBe(true)
const related = await callWebMcp('find_related_resources', { slug, limit: 3 })
expect(related.resources).toHaveLength(3)
expect(related.resources.some((resource: { slug: string }) => resource.slug === slug)).toBe(false)
const allResources = await callWebMcp('browse_collection', {})
const second = await callWebMcp('browse_collection', { page: allResources.nextPage })
expect(second.page).toBe(2)
expect(second.resources[0].slug).not.toBe(allResources.resources[0].slug)

const compact = await callWebMcp('browse_collection', { view: 'compact' })
expect(compact).toEqual({
  ...allResources,
  resources: allResources.resources.map(({ name, url, price, slug }: Record<string, string>) => ({
    name,
    url,
    price,
    slug
  }))
})
expect(await (await get('/api/v1/resources?view=compact', 'application/json')).json()).toEqual(
  compact
)
expect(webMcpTools.every((t: { outputSchema?: object }) => !!t.outputSchema)).toBeTrue()
expect(
  webMcpTools.find((t: { name: string }) => t.name === 'get_resource_details').annotations
    .untrustedContentHint
).toBeTrue()
const rssSources = await callWebMcp('list_rss_sources', {})
const rss = await callWebMcp('search_rss_posts', { version: rssSources.version })
const short = await callWebMcp('search_rss_posts', { version: rss.version, view: 'compact' })
expect(short).toEqual({
  ...rss,
  rows: rss.rows.map(({ title, url, published, source }: import('../shared/rss/posts').Post) => ({
    title,
    url,
    published,
    source: source.name
  }))
})
const three = await callWebMcp('search_rss_posts', {
  view: 'compact',
  version: rss.version,
  limit: 3
})
expect(three.rows).toEqual(short.rows.slice(0, 3))
if (three.next !== null) {
  const more = await callWebMcp('search_rss_posts', {
    view: 'compact',
    version: three.version,
    limit: 3,
    after: three.next
  })
  expect(more.rows).toEqual(short.rows.slice(3, 6))
}
const topics = await callWebMcp('get_rss_facets', { version: rss.version, scope: 'topics' })
const fullFacets = await callWebMcp('get_rss_facets', { version: rss.version })
expect(topics).toEqual({
  version: fullFacets.version,
  topics: fullFacets.topics,
  platforms: fullFacets.platforms
})
const devPosts = await callWebMcp('search_rss_posts', { topics: ['DEV.to'], version: rss.version })
expect(topics.platforms).toContainEqual({ name: 'DEV.to', count: devPosts.total })
for (const post of devPosts.rows) expect(new URL(post.source.url).hostname).toBe('dev.to')
expect(await (await get('/api/v1/rss/facets?scope=topics', 'application/json')).json()).toEqual(
  topics
)
await callWebMcp('get_rss_facets', { scope: 'unknown' }, 400)
await callWebMcp('search_rss_posts', { view: 'invalid' }, 400)
expect(rss.rows.length).toBeLessThanOrEqual(24)
if (rssSources.sources.length) {
  const source = rssSources.sources[0].url
  const filtered = await callWebMcp('search_rss_posts', { sources: [source], version: rss.version })
  expect(filtered.rows.length).toBeGreaterThan(0)
  for (const row of filtered.rows) expect(row.source.url).toBe(source)
}
if (rss.next !== null) {
  const older = await callWebMcp('search_rss_posts', { version: rss.version, after: rss.next })
  const firstPage = new Set(rss.rows.map((row: { url: string }) => row.url))
  expect(older.rows.length).toBeGreaterThan(0)
  for (const row of older.rows) expect(firstPage.has(row.url)).toBe(false)
}

await callWebMcp('search_rss_posts', { after: 24 }, 400)
await callWebMcp('search_rss_posts', { version: 'expired-version' }, 409)
await callWebMcp('browse_collection', { collection: '/saved' }, 404)
await callWebMcp('browse_collection', { price: 'unknown' }, 400)
await callWebMcp('get_resource_details', { slug: 'missing-resource.test' }, 404)
await callWebMcp('list_resource_categories', { extra: 'x'.repeat(8192) }, 413)
await callWebMcp('toString', {}, 404)
console.log('Verified all eight WebMCP tool endpoints, pagination, filters and error responses.')

if (process.argv.includes('--browser')) {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] })
  try {
    const page = await browser.newPage({ baseURL: base })
    await installClient(page)
    await page.goto('/')
    const invoke = (name: string, input = {}) => invokeTool(page, name, input)
    console.log(
      'Public tools discovered at',
      Math.round(await waitForTools(page, webMcpNames)),
      'ms'
    )
    expect((await invoke('get_resource_details_batch', { slugs: [slug] })).results[0]).toEqual(
      profile
    )
    expect((await invoke('get_rss_facets')).version).toBe(rss.version)
    expect((await invoke('list_resource_categories')).all).toStrictEqual(directory.all)
    expect(
      (await invoke('browse_collection', { collection, price: 'free', sort: 'name_asc' })).resources
    ).toStrictEqual(browse.resources)
    expect((await invoke('get_resource_details', { slug })).summary).toBe(profile.summary)
    expect((await invoke('find_related_resources', { slug, limit: 3 })).resources).toStrictEqual(
      related.resources
    )
    expect((await invoke('list_rss_sources', { version: rss.version })).sources).toStrictEqual(
      rssSources.sources
    )
    await page.locator('aside a[href="/rss"]').click()
    await page.waitForURL('**/rss')
    await waitForTools(page, [...webMcpNames, 'preview_rss_view'], ['draft_collection'])
    expect((await invoke('search_rss_posts', { version: rss.version })).rows).toStrictEqual(
      rss.rows
    )
    console.log(
      'Verified native WebMCP registration and invocation in Chromium ' + browser.version() + '.'
    )
  } finally {
    await browser.close()
  }
}
