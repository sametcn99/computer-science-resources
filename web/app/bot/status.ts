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
