import { allowed, type Robots } from '../../../shared/robots'
import { runtime, schemaVersion } from '../../../shared/runtime/database'
import type { BotKey } from '../../../shared/bot-signature'

export function botKeys(db = runtime()): BotKey[] {
  if (!db || schemaVersion(db) < 11) return []
  const row = db
    .query<{ kid: string; x: string }, []>('SELECT kid,x FROM crawler_public_key WHERE id=1')
    .get()
  if (!row || ![row.kid, row.x].every((v) => /^[A-Za-z0-9_-]{43}$/.test(v))) return []
  return [{ kty: 'OKP', crv: 'Ed25519', use: 'sig', kid: row.kid, x: row.x }]
}

export const metrics = {
  requests: 'HTTP requests',
  robots: 'Robots.txt checks',
  blocked: 'Downloads blocked by rules',
  unchanged: 'Unchanged responses (304)',
  throttled: 'Rate limits or retry instructions',
  failed: 'Network and server failures'
}
export function botStats(db = runtime()) {
  const totals = Object.fromEntries(Object.keys(metrics).map((key) => [key, 0])) as Record<
    keyof typeof metrics,
    number
  >
  if (!db || schemaVersion(db) < 10) return null
  const rows = db
    .query<{ event: keyof typeof metrics; n: number }, []>(
      "SELECT event,sum(n) n FROM crawler_daily WHERE day BETWEEN date('now','-6 days') AND date('now') GROUP BY event"
    )
    .all()
  for (const row of rows) if (Object.hasOwn(metrics, row.event)) totals[row.event] = row.n
  return rows.length ? totals : null
}

type Coverage = { blocked: number; evaluated: number; total: number }
const snapshots = new WeakMap<
  NonNullable<ReturnType<typeof runtime>>,
  { until: number; value: Coverage }
>()

// Sources are keyed by their catalog URL. Each row contributes once even if
// several distinct resources share the same feed or the worker retries it.
export function sourceAccess(db = runtime(), now = Date.now()) {
  if (!db || schemaVersion(db) < 10) return null
  const saved = snapshots.get(db)
  if (saved && saved.until > now) return saved.value
  const value: Coverage = { blocked: 0, evaluated: 0, total: 0 }
  const targets = new Map<string, Map<string, number>>()
  for (const { target } of db
    .query<{ target: string }, []>('SELECT coalesce(feed,url) AS target FROM sources')
    .iterate()) {
    value.total++
    const url = URL.parse(target)
    if (!url) continue
    const group = targets.get(url.hostname) ?? new Map<string, number>()
    group.set(url.href, (group.get(url.href) ?? 0) + 1)
    targets.set(url.hostname, group)
  }
  for (const { host, policy } of db
    .query<{ host: string; policy: string }, [number]>(
      'SELECT host,policy FROM crawler_rules WHERE expires>?'
    )
    .iterate(now)) {
    const group = targets.get(host)
    if (!group) continue
    const rules: Robots = JSON.parse(policy)
    for (const [href, count] of group) {
      value.evaluated += count
      if (!allowed(new URL(href), rules, 'feed')) value.blocked += count
    }
  }
  snapshots.set(db, { until: now + 15000, value })
  return value
}
