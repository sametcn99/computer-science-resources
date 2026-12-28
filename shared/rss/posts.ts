import { platforms } from '../../data/rss/views.json'

// Include the trailing slash so similarly named hosts cannot match a platform.
export const platformTopics = platforms.map(({ name, host }) => ({
  name,
  prefix: 'https://' + host + '/'
}))

export function platformTopic(source: Source) {
  return platformTopics.find(({ prefix }) => source.url.startsWith(prefix))?.name
}

export type Source = { name: string; url: string; topic: string; subtopic?: string }

export function topicLabel({ topic, subtopic }: Pick<Source, 'topic' | 'subtopic'>) {
  return subtopic ? topic + ' / ' + subtopic : topic
}

export function matchesTopic(topics: string[], source: Source) {
  if (!topics.length || topics.includes(source.topic) || topics.includes(topicLabel(source)))
    return true
  const platform = platformTopic(source)
  return platform !== undefined && topics.includes(platform)
}
export type Post = {
  author?: string
  webOnly?: boolean
  publisherUrl?: string
  discussion?: { id: number; url: string; label: string; points?: number; comments?: number }
  tag?: string
  articleId?: string
  expiresAt?: number
  opens?: number
  detailViews?: number
  outboundOpens?: number
  shares?: number
  saves?: number
  kind?: 'resource'
  title: string
  url: string
  published: string | null
  summary: string
  source: Source
}

// Keep separate action counts legible in both the reader and Telegram reports.
export function activity(post: Pick<Post, 'opens' | 'shares' | 'saves'>) {
  return (['open', 'share', 'save'] as const)
    .flatMap((action) => {
      const n = post[`${action}s` as const]
      return n && Number.isSafeInteger(n) && n > 0
        ? [n.toLocaleString('en-US') + ' ' + action + (n === 1 ? '' : 's')]
        : []
    })
    .join(' · ')
}

// Keep reader-only excerpts out of exports and delivery queues.
export function redistribute<T extends Post>(post: T): T {
  if (!post.webOnly || post.kind === 'resource') return post
  const copy = { ...post }
  copy.summary = ''
  delete copy.webOnly
  return copy
}
