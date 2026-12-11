import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { CallToolResultSchema } from '@modelcontextprotocol/sdk/types.js'
import { options, save, snapshot, summary } from './common'

const { base, output, runs, values } = options('services', 30, ['--concurrency'])
const concurrency = Number(values.get('--concurrency') ?? 4)
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
  throw Error('Concurrency must be 1–16')
const before = await snapshot(base)
const { version } = before.rss
const first = await (await fetch(base + '/api/v1/rss/posts')).json()
const article = encodeURIComponent(first.rows[0].url)
const slug = 'leetcode.com'
const detail = '/api/v1/resources/' + slug
const query = 'free sql'
const markdown = await (await fetch(base + '/.well-known/search?q=free%20sql')).text()
if (!markdown.includes('[Details]')) throw Error('Expected SQL results')
const home = await (await fetch(base + '/')).text()
const og = home.match(/og:image" content="[^"]+(\/og\/[^"]+)"/)?.[1]
if (!og) throw Error('Missing share image')
type Sample = { ms: number; headers?: number; bytes?: number }
type Probe = () => Promise<Sample>
const results: Record<string, unknown> = {}
async function measure(name: string, probe: Probe, width = 1) {
  // Retain the first observation separately. This is not a server restart.
  const first = await probe()
  await probe()
  const samples: Sample[] = []
  let next = 0
  const start = performance.now()
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (next++ < runs) samples.push(await probe())
    })
  )
  const seconds = (performance.now() - start) / 1000
  const time = summary(samples.map((s) => s.ms))
  const bytes = first.bytes === undefined ? undefined : summary(samples.map((s) => s.bytes!)).p50
  const headers = first.headers === undefined ? undefined : summary(samples.map((s) => s.headers!))
  results[name] = { width, first, time, headers, bytes, perSecond: runs / seconds, samples }
  console.log(name, time.p50.toFixed(2), time.p95.toFixed(2), bytes ?? '-')
}
function http(
  path: string,
  body?: object,
  status = 200,
  headers: Record<string, string> = {}
): Probe {
  const init = body
    ? {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...headers }
      }
    : { headers }
  return async () => {
    const start = performance.now()
    const response = await fetch(base + path, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    })
    const received = performance.now()
    const buffer = await response.arrayBuffer()
    const ms = performance.now() - start
    if (response.status !== status || (!buffer.byteLength && status === 200))
      throw Error(path + ' returned ' + response.status)
    if (body) {
      const parsed = JSON.parse(new TextDecoder().decode(buffer))
      if (
        parsed.error ||
        (path === '/a2a' && parsed.result.message.parts[0].text !== markdown.trimEnd())
      )
        throw Error('Invalid response from ' + path)
    }
    return { ms, headers: received - start, bytes: buffer.byteLength }
  }
}

// Sample distinct catalog pages and immediately repeat each read. Classify by
// the actual ISR header because a previous benchmark may have warmed the server.
const sitemap = await (await fetch(base + '/sitemap.xml')).text()
const details = Array.from(
  sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
  (m) => new URL(m[1]).pathname
).filter((path) => path.startsWith('/resource/'))
if (!details.length) throw Error('Missing detail pages')
const groups = new Map<string, (Sample & { path: string })[]>()
const count = Math.min(runs, details.length)
for (let i = 0; i < count; i++) {
  const path = details[Math.floor((i * details.length) / count)]
  for (const visit of ['first', 'repeat']) {
    const start = performance.now()
    const response = await fetch(base + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    })
    const headers = performance.now() - start
    const bytes = (await response.arrayBuffer()).byteLength
    const ms = performance.now() - start
    if (response.status !== 200 || !bytes) throw Error('Invalid detail response ' + path)
    const name = 'detail.' + visit + '.' + (response.headers.get('x-nextjs-cache') ?? 'unknown')
    const samples = groups.get(name) ?? []
    samples.push({ path, ms, headers, bytes })
    groups.set(name, samples)
  }
}
for (const [name, samples] of groups) {
  const time = summary(samples.map((s) => s.ms))
  const headers = summary(samples.map((s) => s.headers!))
  const bytes = summary(samples.map((s) => s.bytes!)).p50
  results[name] = { width: 1, time, headers, bytes, samples }
  console.log(name, time.n, time.p50.toFixed(2), time.p95.toFixed(2), bytes)
}

const paths = [
  '/api/v1',
  '/api/v1/categories',
  '/api/v1/categories/interactive',
  '/api/v1/stats',
  '/api/v1/sponsors',
  '/api/v1/popular',
  '/api/v1/resources',
  '/api/v1/resources?query=free%20sql',
  '/api/v1/resources?query=python&price=free&sort=name_asc',
  '/api/v1/resources?query=leetcdoe',
  '/api/v1/resources?query=the',
  '/api/v1/resources?page=200',
  detail,
  detail + '/related',
  '/api/v1/rss/topics',
  '/api/v1/rss/facets',
  '/api/v1/rss/posts?limit=5',
  detail + '?include=related,preview',
  '/api/v1/rss/sources',
  '/api/v1/rss/presets',
  '/api/v1/rss/posts',
  '/api/v1/rss/posts?query=python',
  '/api/v1/rss/posts?query=the',
  '/collection-search.json?mode=ranking',
  '/collection-search.json?page=2',
  '/collection-search.json?mode=stacked&page=2',
  '/collection-search.json?mode=runs',
  '/collection-search.json?mode=keys',
  '/collection-search.json?q=python&mode=stacked',
  '/suggestions.json?q=python',
  '/preview.json?slug=' + slug,
  '/related.json?slug=' + slug + '&page=2',
  '/rss/meta.json',
  '/rss/search.json?mode=initial',
  '/rss/search.json?mode=sources',
  '/rss/search.json?mode=keys&stack=1',
  '/rss/search.json?stack=1',
  '/rss/posts.json',
  '/site-icon/leetcode.com',
  '/sitemap.xml',
  '/robots.txt',
  og,
  '/llms.txt',
  '/llms-full.txt',
  '/openapi.json',
  '/api-reference/scalar.js',
  '/markdown',
  '/markdown/resources/interactive',
  '/markdown/resources/interactive/sql-practice',
  '/markdown/resource/' + slug,
  ...[
    'api-catalog',
    'ai-catalog.json',
    'ard.json',
    'poppy.json',
    'agent-card.json',
    'mcp/server-card.json',
    'agent-skills/index.json',
    'agent-skills/search-csbuddy/SKILL.md',
    'search?q=free%20sql'
  ].map((path) => '/.well-known/' + path),
  '/api/webmcp'
]
for (const path of paths) await measure(path, http(path))
const health = await fetch(base + '/worker.json')
if (![200, 503].includes(health.status) || typeof (await health.json()).healthy !== 'boolean')
  throw Error('Invalid worker status')
await measure('/worker.json HTTP ' + health.status, http('/worker.json', undefined, health.status))
const articlePath = '/api/v1/rss/article?version=' + version + '&url='
await measure('article.first', http(articlePath + article))
const posts = await (await fetch(base + '/rss/posts.json')).json()
await measure('article.last', http(articlePath + encodeURIComponent(posts.at(-1).url)))
await measure('rss.next', http('/api/v1/rss/posts?version=' + version + '&after=' + first.next))
await measure(
  'rss.since',
  http(
    '/api/v1/rss/posts?since=' +
      encodeURIComponent(new Date(Date.parse(before.rss.updated) - 7 * 86400000).toISOString())
  )
)
for (const [name, path] of Object.entries({
  rss: '/rss/posts.json',
  preview: '/preview.json?slug=' + slug,
  initial: '/site-icon/missing.example'
})) {
  const tag = (await fetch(base + path, { method: 'HEAD' })).headers.get('etag')
  if (tag)
    await measure(name + '.conditional', http(path, undefined, 304, { 'If-None-Match': tag }))
}
if (before.rank)
  for (const params of [
    'page=2',
    'mode=stacked&page=2',
    'mode=stacked&page=100',
    'mode=keys',
    'mode=runs',
    'mode=stacked&q=python'
  ]) {
    await measure(
      'rank.' + params,
      http('/collection-search.json?rank=' + before.rank + '&' + params)
    )
  }
await measure('bad.page', http('/api/v1/resources?page=0', undefined, 400))
await measure('stale.version', http('/api/v1/rss/posts?version=expired-test', undefined, 409))
const webTools = {
  list_resource_categories: {},
  get_resource_details_batch: { slugs: [slug, 'sqlbolt.com', 'sql-practice.com'] },
  get_rss_facets: {},
  browse_collection: { query },
  get_resource_details: { slug },
  find_related_resources: { slug },
  list_rss_sources: { query: 'The New Stack' },
  search_rss_posts: { query: 'python' }
}
await measure('rest.batch', http('/api/v1/resources/batch', webTools.get_resource_details_batch))
for (const [tool, input] of Object.entries(webTools))
  await measure('web.' + tool, http('/api/webmcp', { tool, input }))
await measure(
  'a2a',
  http(
    '/a2a',
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'SendMessage',
      params: { message: { messageId: 'bench', role: 'ROLE_USER', parts: [{ text: query }] } }
    },
    200,
    { 'A2A-Version': '1.0' }
  )
)

function client() {
  const sdk = new Client({ name: 'csbuddy-benchmark', version: '1.0.0' })
  const connect = () => sdk.connect(new StreamableHTTPClientTransport(new URL('/mcp', base)))
  async function list() {
    const { tools } = await sdk.listTools()
    if (!tools.some((t) => t.name === 'search_resources')) throw Error('Missing search tool')
  }
  async function search() {
    const result = await sdk.callTool(
      { name: 'search_resources', arguments: { q: query } },
      CallToolResultSchema
    )
    const [content] = CallToolResultSchema.parse(result).content
    if (result.isError || content.type !== 'text' || content.text !== markdown.trimEnd())
      throw Error('Unexpected MCP results')
  }
  return { sdk, connect, list, search }
}
function timed(fn: () => Promise<void>): Probe {
  return async () => {
    const start = performance.now()
    await fn()
    return { ms: performance.now() - start }
  }
}
for (const full of [false, true]) {
  await measure(full ? 'mcp.connect+list+search' : 'mcp.connect', async () => {
    const c = client()
    try {
      return await timed(async () => {
        await c.connect()
        if (full) {
          await c.list()
          await c.search()
        }
      })()
    } finally {
      await c.sdk.close()
    }
  })
}
const session = client()
try {
  await session.connect()
  await measure('mcp.list', timed(session.list))
  await measure('mcp.search', timed(session.search))
  for (const [name, input] of Object.entries(webTools)) {
    await measure(
      'mcp.' + name,
      timed(async () => {
        const response = await session.sdk.callTool({ name, arguments: input })
        if (response.isError || !response.structuredContent)
          throw Error('Missing structured result for ' + name)
      })
    )
  }
  if (concurrency > 1) {
    for (const [name, probe] of Object.entries({
      sql: http('/api/v1/resources?query=free%20sql'),
      rss: http('/api/v1/rss/posts?query=the'),
      stack: http(
        '/collection-search.json?mode=stacked&page=2' + (before.rank ? '&rank=' + before.rank : '')
      ),
      mcp: timed(session.search)
    }))
      await measure('parallel.' + name, probe, concurrency)
  }
} finally {
  await session.sdk.close()
}
await save(output, base, before, { runs, concurrency, results })
