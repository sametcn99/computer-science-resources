import { readCatalog } from '../data/catalog'
import { discover, fetchFeed, type FeedPosts } from './rss'
import { download } from './site-preview'

const dir = 'data/rss/'
async function read<T>(file: string, fallback: T): Promise<T> {
  const snapshot = Bun.file(dir + file)
  return (await snapshot.exists()) ? snapshot.json() : fallback
}
const previous = await read<Record<string, string | null>>('feeds.json', {})
const snapshot = await read<{ posts?: Record<string, FeedPosts>; updated?: string }>(
  'posts.json',
  {}
)
const articles = (await readCatalog()).find((category) => category.id === 'articles-research')
if (!articles) throw new Error('Missing articles and research category')
const sources = new Set(
  articles.subcategories.flatMap((topic) => topic.resources.map((r) => r.url))
)
const retry = Bun.argv.includes('--retry')
const concurrency = Number(Bun.env.RSS_REFRESH_CONCURRENCY ?? 24)
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 48)
  throw new Error('RSS_REFRESH_CONCURRENCY must be an integer from 1 to 48')
type FeedResult = { feed: string; posts?: FeedPosts }
const cache = new Map<string, Promise<FeedResult | null>>()
const groups = new Map<string, string[]>()
const results = new Map<string, FeedResult | null>()
let done = 0,
  failures = 0
function getFeed(link: string) {
  let pending = cache.get(link)
  if (!pending) {
    pending = fetchFeed(link).catch(() => null)
    cache.set(link, pending)
  }
  return pending
}
for (const href of sources) {
  const host = new URL(href).hostname
  const group = groups.get(host)
  if (group) group.push(href)
  else groups.set(host, [href])
}
async function check(href: string): Promise<FeedResult | null> {
  const old = previous[href]
  if (old) {
    const result = await getFeed(old)
    if (result) return result
    failures++
    if (!retry) return { feed: old }
  } else if (old === null && !retry) return null
  const page = new URL(href)
  page.protocol = 'https:'
  let links: string[] = []
  try {
    const { url, bytes } = await download(page)
    links = discover(new TextDecoder().decode(bytes), url)
  } catch {}
  // Never assign a shared publisher's site-wide feed to individual journals.
  if (!page.search && (page.pathname === '/' || groups.get(page.hostname)?.length === 1)) {
    for (const path of ['feed', 'rss.xml', 'rss', 'atom.xml', 'feed.xml']) {
      const root = new URL(page)
      root.search = root.hash = ''
      root.pathname = root.pathname.replace(/\/?$/, '/') + path
      links.push(root.href)
    }
  }
  for (const link of new Set(links)) {
    const result = await getFeed(link)
    if (result) return result
  }
  return old ? { feed: old } : null
}
const queue = [...groups.values()].map((group) => group.slice()).sort((a, b) => b.length - a.length)
await Promise.all(
  Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) {
      const group = queue.shift()!
      const href = group.shift()!
      const result = await check(href)
      results.set(href, result)
      if (group.length) queue.push(group)
      if (++done % 100 === 0)
        console.log(
          done,
          'sources checked',
          [...results.values()].filter((x) => x?.posts).length,
          'matched'
        )
    }
  })
)
const feeds: Record<string, string | null> = {}
const posts: Record<string, FeedPosts | undefined> = {}
for (const href of [...sources].sort()) {
  const result = results.get(href)
  feeds[href] = result?.feed ?? null
  if (result) posts[result.feed] = result.posts ?? snapshot.posts?.[result.feed]
}
if (!Object.keys(posts).length || ![...results.values()].some((r) => r?.posts))
  throw Error('No feeds refreshed')
const changed = JSON.stringify(posts) !== JSON.stringify(snapshot.posts)
const updated = changed ? new Date().toISOString() : snapshot.updated
for (const [file, data] of Object.entries({
  'feeds.json': feeds,
  'posts.json': { updated, posts }
}))
  await Bun.write(dir + file, JSON.stringify(data, null, 2) + '\n')
console.log({
  sources: done,
  feeds: Object.keys(posts).length,
  posts: new Set(
    Object.values(posts)
      .flatMap((items) => items ?? [])
      .map((p) => p.url)
  ).size,
  unmatched: Object.values(feeds).filter((x) => !x).length,
  failures
})
