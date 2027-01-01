import { expect } from 'bun:test'
import { chromium } from 'playwright'
import { generateStaticParams } from '../web/app/.well-known/[...document]/route'
import { pages } from '../shared/catalog'

const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const response = await fetch(new URL('/openapi.json', baseURL))
expect(response.status).toBe(200)
const spec = await response.json()
for (const [path, status, field, value] of [
  ['/health/live', 200, 'live', true],
  ['/health/ready', 200, 'ready', true],
  ['/health/ready', 503, 'ready', false]
] as const) {
  const schema = spec.paths[path].get.responses[status].content['application/json'].schema
  expect(schema.properties[field].const).toBe(value)
  expect(schema.required).toContain(field)
  if (field === 'ready') {
    expect(schema.required).toContain('revision')
    expect(schema.properties.revision.type).toEqual(['string', 'null'])
  }
}
const expected = new Set<string>()
const scanner = new Bun.Transpiler({ loader: 'ts' })
const connections = '/api/v1/rss/connections'
for await (const file of new Bun.Glob('web/app/**/route.ts').scan({ dot: true })) {
  const path = file.slice('web/app'.length, -'/route.ts'.length)
  if (path === '/api-reference') continue
  const methods = scanner
    .scan(await Bun.file(file).text())
    .exports.filter((name) => /^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(name))
  expect(methods.length, file).toBeGreaterThan(0)
  if (path === '/api/v2/vaults/[...path]') {
    for (const method of methods) {
      if (method === 'POST')
        for (const op of ['challenge', 'lease']) expected.add(method + ' /api/v2/vaults/{id}/' + op)
      else expected.add(method + ' /api/v2/vaults/{id}')
    }
    continue
  }
  if (path === connections + '/[[...path]]') {
    expect(methods.sort()).toEqual(['DELETE', 'GET', 'PATCH', 'POST'])
    expected.add('POST ' + connections)
    expected.add('POST ' + connections + '/recover')
    for (const method of ['GET', 'PATCH', 'DELETE'])
      expected.add(method + ' ' + connections + '/{id}')
    const service = await Bun.file('webhooks/main.ts').text()
    for (const [, action] of service.matchAll(/action\s*===\s*['"]([\w-]+)['"]/g))
      if (action !== 'secure') expected.add('POST ' + connections + '/{id}/' + action)
    continue
  }
  for (const method of methods) {
    if (path === '/.well-known/[...document]') {
      for (const { document } of generateStaticParams())
        expected.add(method + ' /.well-known/' + document.join('/'))
    } else if (path === '/markdown/[[...path]]') {
      expected.add(method + ' /markdown/resource/{slug}')
      for (const key of pages.keys()) {
        const route = key
          .replace(/\/page\/\d+$/, '/page/{page}')
          .replace(/^\/resources\/(?!page\/)[^/]+/, '/resources/{category}')
          .replace(/^\/resources\/\{category\}\/(?!page\/)[^/]+/, '/resources/{category}/{topic}')
          .replace(/\/(free|freemium|paid)(?=\/|$)/, '/{price}')
          .replace(
            /(\/\{topic\}\/)(?!page\/|\{price\})[^/]+(\/\{price\})?/,
            (_, prefix, price) => prefix + (price ? '{subtopic}' + price : '{price}')
          )
        expected.add(method + ' /markdown' + (route === '/' ? '' : route))
      }
    } else expected.add(method + ' ' + path.replace(/\[(\w+)\]/g, '{$1}'))
  }
}
expected.add('GET /sitemap.xml')
for await (const file of new Bun.Glob('web/pages/api/**/*.ts').scan()) {
  if (file === 'web/pages/api/scalar.js.ts') continue // Scalar's browser bundle
  const alias = '/' + file.slice('web/pages/'.length, -3)
  const canonical = new Map([
    ['/api/rss/posts', '/rss/posts.json'],
    ['/api/llms-full.txt', '/llms-full.txt']
  ]).get(alias)
  expect(canonical, file).toBeDefined()
  for (const path of [canonical, alias])
    for (const method of ['GET', 'HEAD']) expected.add(method + ' ' + path)
}
for (const [path, operations] of Object.entries(spec.paths)) {
  if (!path.startsWith(connections)) continue
  for (const op of Object.values(
    operations as Record<
      string,
      { parameters: { in: string; name: string; required: boolean }[]; security?: unknown }
    >
  )) {
    expect(
      op.parameters.some((p) => p.in === 'header' && p.name === 'X-CSBuddy' && p.required),
      path
    ).toBeTrue()
    const managed = path.includes('/{id}') && !path.endsWith('/unsubscribe')
    expect(op.security ?? spec.security, path).toEqual(managed ? [{ ConnectionKey: [] }] : [])
  }
}
const documented = new Set<string>()
for (const [path, methods] of Object.entries(spec.paths) as [
  string,
  Record<
    string,
    { parameters?: { in: string; name: string; required: boolean }[]; summary: string }
  >
][]) {
  for (const [method, op] of Object.entries(methods)) {
    documented.add(method.toUpperCase() + ' ' + path)
    expect(op.summary, path).toBeTruthy()
    expect(
      (op.parameters ?? [])
        .filter((p) => p.in === 'path' && p.required)
        .map((p) => p.name)
        .sort(),
      path
    ).toEqual(Array.from(path.matchAll(/\{([^}]+)\}/g), (m) => m[1]).sort())
  }
}
expect(
  [...expected].filter((key) => !documented.has(key)),
  'Undocumented operations'
).toEqual([])
expect(
  [...documented].filter((key) => !expected.has(key)),
  'Stale operations'
).toEqual([])
for (const [, ref] of JSON.stringify(spec).matchAll(/"\$ref":"#\/components\/schemas\/([^"]+)"/g))
  expect(spec.components.schemas[ref], ref).toBeDefined()

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 920 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/api-reference')
  await page.locator('a[href*="/GET/api/v1/categories"]').first().waitFor()
  expect(await page.locator('body > header').count()).toBe(0)
  const closed = page.getByRole('button', { name: /Open Group -/ })
  for (let i = 0; i < spec.tags.length && (await closed.count()); i++) await closed.first().click()
  const links = await page
    .locator('a')
    .evaluateAll((nodes) => nodes.map((a) => decodeURIComponent(a.getAttribute('href') ?? '')))
  for (const key of documented)
    expect(
      links.some((link) => link.endsWith('/' + key.replace(' ', ''))),
      key
    ).toBeTrue()
  expect(errors).toEqual([])
  console.log(
    'Matched ' + documented.size + ' operations across source routes, OpenAPI and Scalar.'
  )
} finally {
  await browser.close()
}
