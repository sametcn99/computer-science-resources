import { expect } from 'bun:test'
import { discover, parseFeed, safeUrl, type FeedPosts } from './rss'

const base = new URL('https://example.org/journal/')
const html = `
  <link rel="alternate" type="application/rss+xml" href="feed">
  <link rel="alternate" type="application/rss+xml" href="feed">
  <link rel="alternate" type="application/atom+xml" href="/atom">
  <link rel="alternate" type="application/rss+xml" href="/comments/feed">
  <link rel="alternate" type="application/rss+xml" href="https://example.net/rss">
`
expect(discover(html, base)).toStrictEqual([
  'https://example.org/journal/feed',
  'https://example.org/atom'
])
for (const url of [
  'javascript:alert(1)',
  'https://127.0.0.1',
  'http://example.org',
  'https://user@example.org',
  'https://[::1]/',
  'data:text/html,hello'
])
  expect(!safeUrl(url, base)).toBeTruthy()
const item =
  '<item><title>Test &amp; title</title><link>/post?utm_source=rss</link><description><![CDATA[<script>alert(1)</script><b>Summary</b>]]></description><pubDate>Wed, 06 Dec 2023 12:00:00 GMT</pubDate></item>'
const rss = (body: string) => '<rss version="2.0"><channel>' + body + '</channel></rss>'
expect(parseFeed(rss(item + item), base)).toStrictEqual([
  {
    title: 'Test & title',
    url: 'https://example.org/post',
    summary: 'Summary',
    published: '2023-12-06T12:00:00.000Z'
  }
])
const atom =
  '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom</title><link rel="self" href="/self"/><link href="entry"/><summary>Abstract</summary></entry></feed>'
expect(parseFeed(atom, base)).toStrictEqual([
  { title: 'Atom', url: 'https://example.org/journal/entry', summary: 'Abstract', published: null }
])
expect(
  parseFeed(
    rss(Array.from({ length: 30 }, (_, i) => item.replace('/post', '/post' + i)).join('')),
    base
  ).length
).toBe(20)
for (const invalid of [
  '<html/>',
  rss(item.replace('2023', '2099')),
  '<rss><channel>',
  rss(item.replace('/post', 'javascript:evil')),
  '<!DOCTYPE rss>' + rss(item)
])
  expect(() => parseFeed(invalid, base)).toThrow()

const feeds: Record<string, string | null> = await Bun.file('data/rss/feeds.json').json()
const { updated, posts }: { updated: string; posts: Record<string, FeedPosts> } =
  await Bun.file('data/rss/posts.json').json()
expect(Number.isFinite(Date.parse(updated))).toBeTruthy()
const links = new Set(Object.values(feeds).filter(Boolean))
expect(links.size > 0).toBeTruthy()
expect(links).toStrictEqual(new Set(Object.keys(posts)))
const urls = new Set()
for (const [feed, items] of Object.entries(posts)) {
  expect(safeUrl(feed)).toBeTruthy()
  expect(items.length && items.length <= 20).toBeTruthy()
  expect(new Set(items.map((p) => p.url)).size).toBe(items.length)
  for (const post of items) {
    expect(
      safeUrl(post.url) &&
        post.title.trim() &&
        post.title.length <= 300 &&
        post.summary.length <= 240
    ).toBeTruthy()
    expect(post.published === null || Number.isFinite(Date.parse(post.published))).toBeTruthy()
    urls.add(post.url)
  }
}
console.log('Verified RSS and Atom parsing,', links.size, 'feeds and', urls.size, 'unique posts.')
