import { matches, type Config, type Article } from '../shared/connections'
import { snapshot } from '../shared/rss/snapshot'
export { cacheRanking } from '../shared/rss/snapshot'
export type { Period } from '../shared/rss/schedule'
export function mostRead(c: Config, limit: number) {
  const now = Date.now()
  if (!c.mostRead) return
  const posts = snapshot(c.mostRead, now)
  if (!posts) return
  const result: Article[] = []
  for (const post of posts) {
    if (matches(c, post, now)) result.push(post)
    if (result.length >= limit) break
  }
  return result
}
