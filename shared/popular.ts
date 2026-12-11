import { prices, type Entry, type Price } from './resources'

// A hosting platform's global traffic says little about an individual post or repository.
const sharedHosts = new Set([
  'youtube.com',
  'github.com',
  'medium.com',
  'sourceforge.net',
  'linkedin.com',
  'apple.com',
  'cloudflare.com',
  'behance.net',
  'dribbble.com',
  'dev.to'
])

export function popularPicks(rows: Entry[], ranks: Record<string, number>, global = false) {
  const positions = new Map<string, number>()
  const candidates = rows
    .map((row, index) => {
      const host = new URL(row.url).hostname.replace(/^www\./, '')
      const position = global ? index : (positions.get(row.topic) ?? 0)
      positions.set(row.topic, position + 1)
      // Balance Tranco domain reach with editorial order within the current topic.
      const score = ranks[host] ? ranks[host] * (1 + position / 3) ** 2 : Number.MAX_SAFE_INTEGER
      return { row, host, score }
    })
    .filter((item) => !sharedHosts.has(item.host) && item.row.accessCheck?.status !== 'unconfirmed')
    .sort((a, b) => a.score - b.score)
  const chosen: Entry[] = []
  const hosts = new Set<string>()
  const groups = new Map<string, number>()
  for (const limit of [2, 5]) {
    for (const { row, host } of candidates) {
      const group = global ? row.category : row.topic
      const used = groups.get(group) ?? 0
      if (hosts.has(host) || used >= limit) continue
      chosen.push(row)
      hosts.add(host)
      groups.set(group, used + 1)
      if (chosen.length === 5) return chosen
    }
  }
  return chosen
}

export function popularPicksByPrice(rows: Entry[], ranks: Record<string, number>, global: boolean) {
  return Object.fromEntries(
    prices.map((price) => [
      price,
      popularPicks(
        rows.filter((row) => row.price === price),
        ranks,
        global
      )
    ])
  ) as Record<Price, Entry[]>
}
