import type { Database } from 'bun:sqlite'
import { isTool, type Tool } from '../tools/registry'
import { hour } from './store'

// Include the current partial hour. Read only active tools, with stable ties across releases.
export function toolUsage(db: Database, days: 7 | 30 | 90, now = Date.now()) {
  const end = Math.floor(now / hour) + 1
  const rows = db
    .query<{ id: string; uses: number }, [number, number]>(
      `SELECT label AS id, sum(n) AS uses FROM metric_hourly
     WHERE metric='tool_used' AND bucket>=? AND bucket<?
     GROUP BY label ORDER BY uses DESC, label ASC`
    )
    .all(end - days * 24, end)
  return rows.filter((row): row is { id: Tool; uses: number } => isTool(row.id))
}
