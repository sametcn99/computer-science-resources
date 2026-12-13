import { options } from '../common'
import { maxQuery } from '../../../shared/search'
import { pageSize } from '../../../web/app/shared'

const { base, output } = options('edges', 1)
const resources = '/api/v1/resources'
const feed = '/api/v1/rss/posts'
const cases: { input: string; expected: string; observed: string; ok: boolean; ms: number }[] = []
async function test(input: string, expected: string, probe: () => Promise<string>) {
  const start = performance.now()
  let observed: string
  try {
    observed = await probe()
  } catch (e) {
    observed = String(e)
  }
  cases.push({
    input,
    expected,
    observed,
    ok: expected === observed,
    ms: performance.now() - start
  })
}
async function request(path: string, body?: string) {
  const res = await fetch(base + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    ...(body ? { method: 'POST', body, headers: { 'content-type': 'application/json' } } : {})
  })
  const data = await res.json()
  if (res.ok ? data.error : !data.error)
    throw Error('Unexpected JSON envelope for HTTP ' + res.status)
  return { status: res.status, data }
}
async function read(path: string) {
  const { status, data } = await request(path)
  if (status !== 200) throw Error(path + ' HTTP ' + status)
  return data
}
async function status(path: string, code: number, body?: string) {
  await test(
    body ? 'POST ' + path + ' ' + body : path,
    'HTTP ' + code,
    async () => 'HTTP ' + (await request(path, body)).status
  )
}
for (const page of ['0', '1', '10000', '10001', '1.5', '1&page=2'])
  await status(resources + '?page=' + page, ['1', '10000'].includes(page) ? 200 : 400)
for (const n of [maxQuery - 1, maxQuery, maxQuery + 1])
  await status(resources + '?query=' + 'a'.repeat(n), n <= maxQuery ? 200 : 400)
for (const path of [
  resources,
  feed,
  '/api/v1/rss/sources',
  '/rss/search.json',
  '/collection-search.json',
  '/suggestions.json',
  '/.well-known/search'
]) {
  const key = path.startsWith('/api/') ? 'query' : 'q'
  const limit = 'a'.repeat(maxQuery)
  for (const [label, value, code] of [
    ['100 emoji + a', '😀'.repeat(100) + 'a', 200],
    ['101 emoji', '😀'.repeat(101), 200],
    ['200 code points', limit.slice(1) + '😀', 200],
    ['201 code points', limit + '😀', 400],
    ['trim before validation', ' ' + limit + ' ', 200]
  ] as const) {
    await test(path + ' · ' + label, 'HTTP ' + code, async () => {
      const res = await fetch(base + path + '?' + new URLSearchParams({ [key]: value }), {
        redirect: 'error',
        signal: AbortSignal.timeout(5000)
      })
      await res.arrayBuffer()
      return 'HTTP ' + res.status
    })
  }
}
await test(resources + '?page=10000', 'last page, no next page', async () => {
  const r = await read(resources + '?page=10000')
  return r.page === Math.ceil(r.total / pageSize) && r.nextPage === null && r.resources.length > 0
    ? 'last page, no next page'
    : JSON.stringify([r.page, r.nextPage, r.total, r.resources.length])
})
await test(resources + '?query=zqxvobscure999999', '0 / 0 / null', async () => {
  const r = await read(resources + '?query=zqxvobscure999999')
  return r.total + ' / ' + r.resources.length + ' / ' + r.nextPage
})
for (const n of [0, 1, 6, 7])
  await status(
    resources + '/batch',
    n === 0 || n > 6 ? 400 : 200,
    JSON.stringify({ slugs: Array(n).fill('sqlbolt.com') })
  )
for (const n of [0, 1, 24, 25]) await status(feed + '?limit=' + n, n === 1 || n === 24 ? 200 : 400)
for (const [query, code] of [
  ['after=1', 400],
  ['version=expired-test', 409],
  ['version=expired-test&after=1', 409],
  ['since=invalid', 400]
] as const)
  await status(feed + '?' + query, code)
for (const limit of [1, 7, 24]) {
  await test(feed + '?limit=' + limit + ' → next', 'same unique URLs in export order', async () => {
    const exported: string[] = (await read('/rss/posts.json')).map((p: { url: string }) => p.url)
    const urls: string[] = []
    let version = ''
    let cursor = 0
    for (let i = 0; i <= Math.ceil(exported.length / limit); i++) {
      const path =
        feed + '?limit=' + limit + (cursor ? '&version=' + version + '&after=' + cursor : '')
      const r = await read(path)
      version ||= r.version
      if (!version || r.version !== version || r.rows.length > limit || r.total !== exported.length)
        return 'invalid page at ' + cursor
      urls.push(...r.rows.map((p: { url: string }) => p.url))
      if (r.next === null) {
        if (new Set(urls).size !== urls.length || urls.length !== exported.length)
          return urls.length + ' rows / ' + new Set(urls).size + ' unique'
        const index = urls.findIndex((url, i) => url !== exported[i])
        return index === -1 ? 'same unique URLs in export order' : 'first mismatch at ' + index
      }
      if (!Number.isSafeInteger(r.next) || r.next <= cursor)
        return 'cursor ' + cursor + ' → ' + r.next
      cursor = r.next
    }
    return 'did not terminate'
  })
}
for (const path of [resources + '?query=SQL&price=free', feed + '?limit=24']) {
  await test('6 × ' + path, '6 identical nonempty pages', async () => {
    const control = await read(path)
    if (!(control.rows ?? control.resources).length) return 'empty control'
    const responses = await Promise.all(Array.from({ length: 6 }, () => read(path)))
    return (
      responses.filter((r) => JSON.stringify(r) === JSON.stringify(control)).length +
      ' identical nonempty pages'
    )
  })
}
await Bun.write(output, JSON.stringify(cases, null, 2))
console.log(
  cases.length,
  'cases',
  cases.filter((c) => !c.ok)
)
if (cases.some((c) => !c.ok)) process.exitCode = 1
