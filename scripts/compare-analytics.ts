// Read daily aggregates from the three independent collectors. Never send provider data to the public API.
import { execFileSync } from 'node:child_process'
import type { Summary } from '../web/app/metrics/schema'

const day = 86400000
const end = Math.floor(Date.now() / day) * day
const date = (t: number) => new Date(t).toISOString().slice(0, 10)
const start = end - 7 * day
const cf = 'https://api.cloudflare.com/client/v4'
const umami = 'https://umami.sametcc.me/api/websites/5cd980bf-577e-45b2-ab15-4b414a827469'
function credential(service: string) {
  try {
    return execFileSync(
      'secret-tool',
      ['lookup', 'service', service, 'account', 'csbuddy', 'field', 'token'],
      { encoding: 'utf8', timeout: 6000, stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim()
  } catch {
    return ''
  }
}
async function read<T>(url: string, token?: string, body?: string): Promise<T> {
  const res = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'content-type': 'application/json' } : {})
    },
    body
  })
  if (!res.ok)
    throw Error(
      res.status === 401
        ? 'authentication failed'
        : res.status === 403
          ? 'access denied'
          : 'HTTP ' + res.status
    )
  return res.json()
}
const rows = Array.from({ length: 7 }, (_, i) => ({
  date: date(start + i * day),
  native: null as null | number,
  umami: null as null | number,
  cloudflare: null as null | number
}))
async function run(name: string, fn: () => Promise<void>) {
  try {
    await fn()
  } catch (e) {
    const reason =
      e instanceof Error &&
      /^(authentication failed|access denied|HTTP \d+|missing credential|zone inaccessible|report unavailable)$/.test(
        e.message
      )
        ? e.message
        : 'unavailable'
    console.warn(name, reason)
    process.exitCode = 2
  }
}
await run('Native', async () => {
  const result = await read<Summary>(
    'https://csbuddy.dev/api/analytics/summary?from=' + date(start) + '&to=' + date(end - day)
  )
  for (const row of rows)
    if (result.since && result.since <= Date.parse(row.date))
      row.native = result.daily.find((r) => r.day === row.date)?.views ?? null
})
await run('Umami', async () => {
  const token = credential('umami')
  if (!token) throw Error('missing credential')
  for (const row of rows) {
    const t = Date.parse(row.date)
    const data = await read<{ pageviews: number | { value: number } }>(
      umami + '/stats?host=csbuddy.dev&startAt=' + t + '&endAt=' + (t + day - 1),
      token
    )
    const n = typeof data.pageviews === 'number' ? data.pageviews : data.pageviews?.value
    if (!Number.isSafeInteger(n)) throw Error('report unavailable')
    row.umami = n
  }
})
await run('Cloudflare Web Analytics', async () => {
  const token = credential('cloudflare')
  if (!token) throw Error('missing credential')
  const zones = await read<{ result: { account: { id: string } }[] }>(
    cf + '/zones?name=csbuddy.dev',
    token
  )
  const id = zones.result[0]?.account.id
  if (!id) throw Error('zone inaccessible')
  const query = `query Totals($account:String!, $start:Date!, $end:Date!) {
 viewer { accounts(filter:{accountTag:$account}) {
 totals:rumPageloadEventsAdaptiveGroups(limit:7,filter:{requestHost:"csbuddy.dev",date_geq:$start,date_leq:$end}) {
 dimensions { date } count } } } }`
  const result = await read<{
    errors?: unknown[]
    data?: { viewer: { accounts: { totals: { dimensions: { date: string }; count: number }[] }[] } }
  }>(
    cf + '/graphql',
    token,
    JSON.stringify({ query, variables: { account: id, start: date(start), end: date(end - day) } })
  )
  const totals = result.data?.viewer.accounts[0]?.totals
  if (result.errors?.length || !totals) throw Error('report unavailable')
  for (const row of rows)
    row.cloudflare = totals.find((x) => x.dimensions.date === row.date)?.count ?? null
})
console.table(rows)
for (const row of rows)
  for (const key of ['umami', 'cloudflare'] as const) {
    const n = row[key]
    if (n === null || row.native === null || Math.max(n, row.native) < 100) continue
    if (Math.abs(n - row.native) > Math.max(n, row.native) * 0.3)
      console.warn('Review daily coverage', row.date, key)
  }
