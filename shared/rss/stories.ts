import { normalize } from '../search'
import { articleIdentity } from './links'
import type { Post } from './posts'

export type StoryReason = 'original' | 'byline'
export const reasons: Record<StoryReason, string> = {
  original: 'Same original link',
  byline: 'Matching title, byline and opening text'
}
export type Membership = { position: number; group: number; reason: StoryReason }

// One pass over the publication. Never cluster by a topic, release or headline alone.
// Compare with the first copy in the interval to avoid chaining weak matches.
export function storyMembership(posts: Post[]) {
  const groups = new Map<
    string,
    { group: number; at: number; publishers: Set<string>; reason: StoryReason }
  >()
  const result = new Map<number, Membership>()
  for (const [index, p] of posts.entries()) {
    if (p.kind || !p.published) continue
    const at = Date.parse(p.published)
    const position = index + 1
    const title = normalize(p.title)
    const byline = normalize(p.author ?? '')
    const lead = p.webOnly ? '' : normalize(p.summary).slice(0, 120)
    const keys: [string, StoryReason][] = [
      ['url:' + articleIdentity(p.publisherUrl ?? p.url), 'original']
    ]
    if (
      title.length >= 28 &&
      new Set(title.split(' ')).size >= 5 &&
      byline.length >= 4 &&
      !/^(?:editor|team|staff|admin|anonymous|unknown|author|news|editorial staff)$/.test(byline) &&
      lead.length >= 72 &&
      !lead.startsWith(title) &&
      new Set(lead.split(' ')).size >= 10
    )
      keys.push([['copy', title, byline, lead].join('|'), 'byline'])
    for (const [key, reason] of keys) {
      const prior = groups.get(key)
      if (!prior || (reason === 'byline' && Math.abs(prior.at - at) > 14 * 86400000)) {
        groups.set(key, { group: position, at, publishers: new Set([p.source.url]), reason })
        continue
      }
      if (prior.publishers.has(p.source.url)) continue
      const existing = result.get(prior.group)
      if (existing && existing.group !== prior.group) continue
      prior.publishers.add(p.source.url)
      result.set(prior.group, { position: prior.group, group: prior.group, reason: prior.reason })
      result.set(position, { position, group: prior.group, reason })
      break
    }
  }
  return [...result.values()]
}

export function groupRows<T>(rows: T[], key: (row: T) => number | string | undefined) {
  const map = new Map<number | string, T[]>()
  const groups: T[][] = []
  for (const row of rows) {
    const id = key(row)
    const found = id === undefined ? undefined : map.get(id)
    if (found) found.push(row)
    else {
      const current = [row]
      groups.push(current)
      if (id !== undefined) map.set(id, current)
    }
  }
  return groups
}
