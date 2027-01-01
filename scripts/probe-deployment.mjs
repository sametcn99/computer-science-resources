// Node 22+ for public checks or Bun inside the isolated origin probe.
import { setTimeout as sleep } from 'node:timers/promises'
const origin = 'https://csbuddy.dev'
const duration = Number(process.argv[2] || 720)
const interval = Number(process.argv[3] || 5)
if (!(duration > 0 && interval >= 1)) throw Error('Expected duration and interval in seconds')
const paths = [
  '/health/ready',
  '/',
  '/api/v1/resources?query=python',
  '/rss',
  '/rss/meta.json',
  '/resource/sqlbolt.com'
]
const session = '/api/v1/rss/connections/session'
let cookie = ''
const totals = {}
let failures = 0
let stop = false
let workerReady = false
process.on('SIGINT', () => {
  stop = true
})
process.on('SIGTERM', () => {
  stop = true
})
async function check(path) {
  let status = 'network'
  try {
    const r = await fetch(origin + path, {
      headers: {
        ...(path === session
          ? { 'X-CSBuddy': 'connections', 'X-CSBuddy-Browser': '1', ...(cookie ? { cookie } : {}) }
          : {}),
        DNT: '1',
        'User-Agent': 'CSBuddy-Deployment-Check/1.0'
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(path === session ? 16000 : 8000)
    })
    status = String(r.status)
    if (r.status === 200) {
      if (path === '/health/ready') {
        if (!(await r.json()).ready) status = 'unready'
      } else if (path === session) {
        cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie
        const data = await r.json()
        if (!data.csrf || !Array.isArray(data.ids)) status = 'invalid session'
      } else if (path.startsWith('/api/')) {
        if (!(await r.json()).resources?.length) status = 'empty search'
      } else if (path === '/rss/meta.json') {
        if (!(await r.json()).count) status = 'empty RSS'
      } else if (path === '/worker.json') {
        if (!(await r.json()).healthy) status = 'starting'
      } else if (!(await r.text()).includes('CSBuddy')) status = 'unexpected page'
    } else await r.body?.cancel()
  } catch {
    status = 'network'
  }
  totals[path] ??= {}
  const result = totals[path]
  result[status] = (result[status] ?? 0) + 1
  if (path === '/worker.json') workerReady = status === '200'
  else if (status !== '200') {
    failures++
    console.error(new Date().toISOString(), path, status)
  }
}
const end = Date.now() + duration * 1000
let runs = 0
while (!stop && Date.now() < end) {
  const start = Date.now()
  await Promise.all(
    paths.map(check).concat(runs % 5 === 0 ? [check('/worker.json'), check(session)] : [])
  )
  if (++runs % 30 === 0) console.log(new Date().toISOString(), runs, failures)
  await sleep(Math.max(0, interval * 1000 - (Date.now() - start)))
}
await check('/worker.json')
console.log(JSON.stringify({ runs, failures, workerReady, totals }))
if (failures || !workerReady) process.exitCode = 1
