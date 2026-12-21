import type { Database } from 'bun:sqlite'
import { hour } from './store'

export type Sample = {
  views: number
  documents: number
  html: number
  accepted: number
  failed: number
  duplicates: number
}
export function sample(dbs: Database[], end: number, hours: number): Sample {
  const total: Sample = { views: 0, documents: 0, html: 0, accepted: 0, failed: 0, duplicates: 0 }
  for (const db of dbs) {
    const v = db
      .query<Pick<Sample, 'views' | 'documents' | 'html'>, [number, number]>(`SELECT
 coalesce(sum(n) FILTER(WHERE metric='views'),0) views,
 coalesce(sum(n) FILTER(WHERE metric='coverage' AND label='documents'),0) documents,
 coalesce(sum(n) FILTER(WHERE metric='coverage' AND label='html'),0) html
 FROM metric_hourly WHERE bucket>=? AND bucket<?`)
      .get(end - hours, end)!
    const counts = db
      .query<Pick<Sample, 'accepted' | 'duplicates' | 'failed'>, [number, number]>(`SELECT
 coalesce(sum(n) FILTER(WHERE state='v2.accepted'),0) accepted,
 coalesce(sum(n) FILTER(WHERE state='v2.duplicate'),0) duplicates,
 coalesce(sum(n) FILTER(WHERE state IN ('v2.failed','v2.error')),0) failed
 FROM metric_health WHERE bucket>=? AND bucket<?`)
      .get(end - hours, end)!
    for (const [k, n] of Object.entries({ ...v, ...counts })) total[k as keyof Sample] += n
  }
  return total
}
export function anomalies(current: Sample, baseline: Sample) {
  const warnings: string[] = []
  if (current.failed) warnings.push('write failures')
  if (current.html >= 30 && current.documents === 0) warnings.push('document events stopped')
  if (current.duplicates > 10 && current.duplicates > 0.1 * current.accepted)
    warnings.push('high retry rate')
  if (
    current.html >= 100 &&
    baseline.html >= 300 &&
    baseline.documents > 0 &&
    current.documents / current.html < (0.5 * baseline.documents) / baseline.html
  )
    warnings.push('document coverage dropped')
  return warnings
}
let last = -1
export function review(dbs: Database[], now = Date.now()) {
  const end = Math.floor(now / hour)
  if (last === end) return
  const current = sample(dbs, end, 1)
  const warnings = anomalies(current, sample(dbs, end - 1, 24 * 7))
  if (warnings.length) console.warn('CSBuddy analytics alert', warnings, current)
  if (end % 24 === 0) console.info('CSBuddy analytics daily UTC', sample(dbs, end, 24))
  last = end
}
