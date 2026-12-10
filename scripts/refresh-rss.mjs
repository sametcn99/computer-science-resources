import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { readCatalog } from '../data/catalog.ts'
import { discover, fetchFeed } from './rss.mjs'
import { download } from './site-preview.mjs'

const dir = 'data/rss/'
const read = (file) => (existsSync(dir + file) ? JSON.parse(readFileSync(dir + file, 'utf8')) : {})
const previous = read('feeds.json')
const snapshot = read('posts.json')
const sources = new Set(
  readCatalog()
    .find((c) => c.id === 'articles-research')
    .subcategories.flatMap((t) => t.resources.map((r) => r.url))
)
const retry = process.argv.includes('--retry')
const cache = new Map(),
  groups = new Map(),
  results = new Map()
let done = 0,
  failures = 0
function getFeed(link) {
  if (!cache.has(link))
    cache.set(
      link,
      fetchFeed(link).catch(() => null)
    )
  return cache.get(link)
}
for (const href of sources) {
  const host = new URL(href).hostname
  if (!groups.has(host)) groups.set(host, [])
  groups.get(host).push(href)
}
async function check(href) {
  const old = previous[href]
  if (old) {
    const result = await getFeed(old)
    if (result) return result
    failures++
    if (!retry) return { feed: old }
  } else if (old === null && !retry) return null
  const page = new URL(href)
  page.protocol = 'https:'
  let links = []
  try {
    const { url, bytes } = await download(page)
    links = discover(bytes.toString(), url)
  } catch {}
  // Never assign a shared publisher's site-wide feed to individual journals.
  if (!page.search && (page.pathname === '/' || groups.get(page.hostname).length === 1)) {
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
  Array.from({ length: 24 }, async () => {
    while (queue.length) {
      const group = queue.shift()
      const href = group.shift()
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
const feeds = {},
  posts = {}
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
  writeFileSync(dir + file, JSON.stringify(data, null, 2) + '\n')
console.log({
  sources: done,
  feeds: Object.keys(posts).length,
  posts: new Set(
    Object.values(posts)
      .flat()
      .map((p) => p.url)
  ).size,
  unmatched: Object.values(feeds).filter((x) => !x).length,
  failures
})
