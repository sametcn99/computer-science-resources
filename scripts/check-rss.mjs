import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { discover, parseFeed, safeUrl } from './rss.mjs'

const base = new URL('https://example.org/journal/')
const html = `
  <link rel="alternate" type="application/rss+xml" href="feed">
  <link rel="alternate" type="application/rss+xml" href="feed">
  <link rel="alternate" type="application/atom+xml" href="/atom">
  <link rel="alternate" type="application/rss+xml" href="/comments/feed">
  <link rel="alternate" type="application/rss+xml" href="https://example.net/rss">
`
assert.deepEqual(discover(html, base), [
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
  assert(!safeUrl(url, base))
const item =
  '<item><title>Test &amp; title</title><link>/post?utm_source=rss</link><description><![CDATA[<script>alert(1)</script><b>Summary</b>]]></description><pubDate>Wed, 06 Dec 2023 12:00:00 GMT</pubDate></item>'
const rss = (body) => '<rss version="2.0"><channel>' + body + '</channel></rss>'
assert.deepEqual(parseFeed(rss(item + item), base), [
  {
    title: 'Test & title',
    url: 'https://example.org/post',
    summary: 'Summary',
    published: '2023-12-06T12:00:00.000Z'
  }
])
const atom =
  '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom</title><link rel="self" href="/self"/><link href="entry"/><summary>Abstract</summary></entry></feed>'
assert.deepEqual(parseFeed(atom, base), [
  { title: 'Atom', url: 'https://example.org/journal/entry', summary: 'Abstract', published: null }
])
assert.equal(
  parseFeed(
    rss(Array.from({ length: 30 }, (_, i) => item.replace('/post', '/post' + i)).join('')),
    base
  ).length,
  20
)
for (const invalid of [
  '<html/>',
  rss(item.replace('2023', '2099')),
  '<rss><channel>',
  rss(item.replace('/post', 'javascript:evil')),
  '<!DOCTYPE rss>' + rss(item)
])
  assert.throws(() => parseFeed(invalid, base))

const read = (file) => JSON.parse(readFileSync('data/rss/' + file + '.json', 'utf8'))
const feeds = read('feeds')
const { updated, posts } = read('posts')
assert(Number.isFinite(Date.parse(updated)))
const links = new Set(Object.values(feeds).filter(Boolean))
assert(links.size > 0)
assert.deepEqual(links, new Set(Object.keys(posts)))
const urls = new Set()
for (const [feed, items] of Object.entries(posts)) {
  assert(safeUrl(feed))
  assert(items.length && items.length <= 20)
  assert.equal(new Set(items.map((p) => p.url)).size, items.length)
  for (const post of items) {
    assert(
      safeUrl(post.url) &&
        post.title.trim() &&
        post.title.length <= 300 &&
        post.summary.length <= 240
    )
    assert(post.published === null || Number.isFinite(Date.parse(post.published)))
    urls.add(post.url)
  }
}
console.log('Verified RSS and Atom parsing,', links.size, 'feeds and', urls.size, 'unique posts.')
