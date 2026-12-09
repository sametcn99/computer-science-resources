import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readCatalog } from '../data/catalog.ts'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const base = process.env.SITE_URL ?? 'http://127.0.0.1:3000'
const categories = readCatalog()
const rows = categories.flatMap((c) => c.subcategories.flatMap((s) => s.resources))
const urls = new Set(rows.map((r) => new URL(r.url).href))
async function get(path, type, accept = '*/*') {
  const response = await fetch(new URL(path, base), { headers: { accept } })
  assert.equal(response.status, 200, path)
  assert.equal(response.headers.get('content-type')?.split(';')[0], type, path)
  return response
}

const html = await get('/', 'text/html', 'text/html, text/markdown;q=0.2')
assert.match(html.headers.get('vary'), /\bAccept\b/i)
assert.match(html.headers.get('link'), /rel="api-catalog"/)
const home = await html.text()
assert.match(
  home,
  /<form [^>]*toolname="search_resources"[^>]*toolautosubmit=[^>]*tooldescription=/
)
assert.match(home, /name="agent:endpoint"/)
const robots = await (await get('/robots.txt', 'text/plain')).text()
assert.match(robots, /Content-Signal: .*search=yes/)
assert.match(robots, /User-agent: OAI-SearchBot/)
const index = await (await get('/llms.txt', 'text/plain')).text()
for (const c of categories) assert(index.includes('/resources/' + c.id + ')'))
const full = await (await get('/llms-full.txt', 'text/plain')).text()
const listed = [...full.matchAll(/^-.+?\(<([^>]+)>\)/gm)].map((m) => m[1])
assert.deepEqual(new Set(listed), urls)
const detailLinks = Array.from(
  full.matchAll(/\[Details\]\((https?:\/\/[^)]+)\)/g),
  (m) => new URL(m[1]).pathname
)
assert.equal(new Set(detailLinks).size, listed.length)
const detail = await (await get(detailLinks[0], 'text/markdown', 'text/markdown')).text()
assert(detail.includes('(<' + listed[0] + '>)'))
for (const path of ['/', '/resources/' + categories[0].id]) {
  const md = await (await get(path, 'text/markdown', 'text/markdown')).text()
  assert(md.startsWith('---\nagent:'))
  assert.match(md, /\(<https?:\/\//)
}
const catalog = await (await get('/.well-known/api-catalog', 'application/linkset+json')).json()
const api = catalog.linkset[0]
const spec = await (
  await get(new URL(api['service-desc'][0].href).pathname, 'application/json')
).json()
const endpoint = new URL(api.anchor).pathname
assert(spec.paths[endpoint].get)
assert.equal((await fetch(new URL(endpoint, base))).status, 400)
const sample = rows.findLast((row) => row.url.length <= 200) ?? rows.at(-1)
const q = sample.url.slice(0, 200)
const search = await get(endpoint + '?q=' + encodeURIComponent(q), 'text/markdown')
assert(search.headers.has('accept-query'))
const results = await search.text()
assert(results.includes('<' + new URL(sample.url).href + '>'))
const skillIndex = await (
  await get('/.well-known/agent-skills/index.json', 'application/json')
).json()
for (const skill of skillIndex.skills) {
  const bytes = await (await get(new URL(skill.url).pathname, 'text/markdown')).arrayBuffer()
  assert.equal(
    skill.digest,
    'sha256:' + createHash('sha256').update(new Uint8Array(bytes)).digest('hex')
  )
}
const ard = await get('/.well-known/ard.json', 'application/json')
assert.equal(ard.headers.get('access-control-allow-origin'), '*')
const manifest = await ard.json()
assert.deepEqual(
  manifest,
  await (await get('/.well-known/ai-catalog.json', 'application/json')).json()
)
const card = await (await get(new URL(manifest.entries[0].url).pathname, 'application/json')).json()
const client = new Client({ name: 'catalog-check', version: '1.0.0' })
try {
  await client.connect(
    new StreamableHTTPClientTransport(new URL(new URL(card.endpoint).pathname, base))
  )
  assert.deepEqual(client.getServerVersion(), card.serverInfo)
  const tools = await client.listTools()
  assert(
    tools.tools.some((tool) => tool.name === 'search_resources' && tool.annotations?.readOnlyHint)
  )
  const result = await client.callTool({ name: 'search_resources', arguments: { q } })
  assert.equal(result.content[0].text, results.trimEnd())
} finally {
  await client.close()
}
console.log(`Verified agent discovery, Markdown, ${urls.size} links, skill digests and MCP search.`)
