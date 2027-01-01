import { classify } from '../../../shared/resource-facets'
import type { Entry } from '../../../shared/resources'
import type { Post } from '../../../shared/rss/posts'
import { articleIdentity } from '../../../shared/rss/links'
import type { Settings, Queued } from '../profile/local'
import { visibility } from './library'
import { publishedSince, type Visit } from './visits'

export type StoryPost = Omit<Post, 'summary'> & { story?: number }
export type Card = {
  entry?: Entry
  name: string
  href: string
  url: string
  topic: string
  addedAt: string
}
export type PickGroup = { title: string; options: Card[] }
export type Brief = {
  version: string
  updated: string
  unavailable: boolean
  suggestions: PickGroup[]
  posts: StoryPost[]
  resources: Card[]
  nextPosts: number | null
  nextResources: number | null
}
export type ReadingItem = { item: Queued | StoryPost; reason: string; publisher: string }

export function preferred(text: string, interests: string[]) {
  return interests.length > 0 && classify(text).some((topic) => interests.includes(topic))
}
export function dailyPicks(
  groups: PickGroup[],
  day: number,
  seen: Set<string>,
  paper?: StoryPost,
  interests: string[] = [],
  shuffle = 0
) {
  const picks: { card: Card; reason: string; post?: StoryPost }[] = []
  for (const { title, options } of groups) {
    if (paper && title === 'Research') {
      const url = paper.publisherUrl ?? paper.url
      if (!seen.has(articleIdentity(url))) {
        seen.add(articleIdentity(url))
        picks.push({
          card: { url, href: url, name: paper.title, topic: paper.source.name, addedAt: '' },
          reason: 'Research paper',
          post: paper
        })
        continue
      }
    }
    const available = options.filter((c) => !seen.has(articleIdentity(c.url)))
    const preferredRows = available.filter((c) => preferred(c.topic + ' ' + c.name, interests))
    const pool = preferredRows.length ? preferredRows : available
    if (pool.length) {
      // Date picks the first matching entry. Manual shuffle walks every eligible option.
      const first = pool[((day % pool.length) + pool.length) % pool.length]
      const start = available.indexOf(first)
      const card = available[(start + shuffle) % available.length]
      seen.add(articleIdentity(card.url))
      picks.push({ card, reason: title })
    }
  }
  return picks
}

export function dashboard(
  brief: Brief | undefined,
  prefs: Settings,
  read: string[],
  visit: Visit | undefined,
  day: number,
  stories: boolean,
  now: number,
  favorites: string[],
  saved: Post[],
  queueEnabled: boolean,
  interests: string[] = [],
  extraSeen: string[] = [],
  shuffle = 0
) {
  const availability = visibility(prefs, now)
  const eligible = (brief?.posts ?? []).filter(
    (row) => (!row.expiresAt || row.expiresAt > now) && availability.visible(row)
  )
  const marked = new Set(read)
  const unread = eligible.filter((p) => !marked.has(p.url))
  const published = eligible.filter((p) => publishedSince(visit, Date.parse(p.published ?? '')))
  const added = (brief?.resources ?? []).filter((r) => publishedSince(visit, Date.parse(r.addedAt)))
  const seen = new Set<string>()
  const groups = new Set<number>()
  const today: ReadingItem[] = []
  const byUrl = new Map(eligible.map((p) => [p.url, p]))
  function choose(item: Queued | StoryPost, reason: string) {
    const key = articleIdentity(item.publisherUrl ?? item.url)
    const story = stories ? byUrl.get(item.url)?.story : undefined
    if (today.length >= 3 || seen.has(key) || (story && groups.has(story))) return
    if (story) groups.add(story)
    seen.add(key)
    today.push({ item, reason, publisher: 'publisher' in item ? item.publisher : item.source.name })
  }
  if (queueEnabled)
    for (const row of prefs.queue) {
      choose(row, 'Queued')
      if (today.length === 3) break
    }
  const priority = (post: StoryPost) =>
    Number(preferred([post.source.topic, post.source.subtopic, post.title].join(' '), interests))
  const ordered = interests.length
    ? unread.slice().sort((a, b) => priority(b) - priority(a))
    : unread
  for (const row of ordered) {
    if (availability.follows(row)) choose(row, 'Following')
    if (today.length === 3) break
  }
  if (today.length < 3) {
    const reason = (row: StoryPost) =>
      priority(row)
        ? 'Your interests'
        : prefs.follows.length || prefs.bylines.length
          ? 'Explore'
          : 'Latest'
    const publishers = new Set<string>()
    for (const row of ordered) {
      if (publishers.has(row.source.url)) continue
      publishers.add(row.source.url)
      choose(row, reason(row))
      if (today.length === 3) break
    }
    for (const row of ordered) {
      choose(row, reason(row))
      if (today.length === 3) break
    }
  }
  for (const url of [
    ...extraSeen,
    ...prefs.queue.map((p) => p.publisherUrl ?? p.url),
    ...prefs.follows,
    ...prefs.muted,
    ...favorites,
    ...prefs.recent.map((r) => r.url),
    ...saved.flatMap((p) => [p.source.url, p.publisherUrl ?? p.url])
  ])
    seen.add(articleIdentity(url))
  for (const row of today) if ('source' in row.item) seen.add(articleIdentity(row.item.source.url))
  // Only direct paper links from scholarly publishers qualify. Do not turn an
  // arbitrary blog post about a paper into a research recommendation.
  const papers = unread.filter((p) => {
    if (p.source.topic !== 'Research Archives' && p.source.topic !== 'Academic Journals')
      return false
    const url = p.publisherUrl ?? p.url
    return (
      !seen.has(articleIdentity(url)) &&
      !(stories && p.story && groups.has(p.story)) &&
      /(?:\/abs\/\d{4}\.\d{4,5}(?:v\d+)?$|\/(?:doi\/)?10\.\d{4,9}\/.+)/i.test(new URL(url).pathname)
    )
  })
  const picks = dailyPicks(
    brief?.suggestions ?? [],
    day,
    seen,
    papers.length ? papers[(day + shuffle) % papers.length] : undefined,
    interests,
    shuffle
  )
  const oldest = brief?.resources.at(-1)
  return {
    eligible,
    today,
    picks,
    unread,
    published,
    added,
    partialResources:
      brief?.nextResources != null &&
      (!oldest || !visit?.previous || Date.parse(oldest.addedAt) > visit.previous)
  }
}
