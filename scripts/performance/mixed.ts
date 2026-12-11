import { options, snapshot, summary } from './common'

const { base, output, runs: seconds, values } = options('mixed', 300, ['--concurrency', '--pause'])
const concurrency = Number(values.get('--concurrency') ?? 4)
const pause = Number(values.get('--pause') ?? 150)
if (
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 16 ||
  seconds > 3600 ||
  !Number.isFinite(pause) ||
  pause < 0 ||
  pause > 5000
)
  throw Error('Use 1–16 clients, 1–3600 seconds and 0–5000 ms pause.')
const before = await snapshot(base)
const routes = [
  '/collection-search.json?mode=stacked&rank=latest&page=2',
  '/api/v1/resources?query=SQL&price=free',
  '/api/v1/rss/posts?limit=5',
  '/collection-search.json?mode=stacked&rank=latest&page=100',
  '/api/v1/resources/leetcode.com?include=related',
  '/api/v1/rss/facets',
  '/rss/search.json?stack=1',
  '/api/webmcp',
  '/api/v1/resources?query=python',
  '/collection-search.json?collection=/resources/interactive&mode=stacked&rank=latest'
]
const stats = new Map<string, number[]>()
const orders = new Map<string, number>()
const errors = new Map<string, number>()
const started = Date.now()
let index = 0
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (Date.now() - started < seconds * 1000) {
      const route = routes[index++ % routes.length]
      const start = performance.now()
      try {
        const response = await fetch(base + route, {
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
          ...(route === '/api/webmcp'
            ? {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  tool: 'get_resource_details_batch',
                  input: { slugs: ['sqlbolt.com', 'sql-practice.com'] }
                })
              }
            : {})
        })
        if (!response.ok) throw Error('HTTP ' + response.status)
        const data = await response.json()
        if (!data || data.error) throw Error('Invalid JSON result')
        const elapsed = performance.now() - start
        const order = response.headers.get('server-timing')?.match(/order;desc="(\w+)"/)?.[1]
        if (order) orders.set(order, (orders.get(order) ?? 0) + 1)
        const samples = stats.get(route) ?? []
        samples.push(elapsed)
        stats.set(route, samples)
      } catch (error) {
        const key = route + ' ' + String(error)
        errors.set(key, (errors.get(key) ?? 0) + 1)
      }
      if (pause) await Bun.sleep(pause)
    }
  })
)
const finished = Date.now()
const after = await snapshot(base)
const results = Object.fromEntries(
  [...stats].map(([route, samples]) => [route, { time: summary(samples), samples }])
)
await Bun.write(
  output,
  JSON.stringify({
    started,
    finished,
    base,
    seconds,
    concurrency,
    pause,
    before,
    after,
    orders: Object.fromEntries(orders),
    errors: Object.fromEntries(errors),
    results
  }) + '\n'
)
console.log(output, index, 'requests', Object.fromEntries(orders), Object.fromEntries(errors))
if (errors.size) process.exitCode = 1
