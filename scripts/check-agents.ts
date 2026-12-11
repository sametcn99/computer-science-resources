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
const skillIndex = await (
  await get('/.well-known/agent-skills/index.json', 'application/json')
).json()
for (const skill of skillIndex.skills) {
  const bytes = await (await get(new URL(skill.url).pathname, 'text/markdown')).arrayBuffer()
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
