import { inspector } from '../inspector'
import { parseRobots } from '../robots'
import './check-rss-quality'
import { expect, spyOn } from 'bun:test'
import { catalogSources, sites } from '../catalog'
import { matchesTopic } from '../../shared/rss/posts'
import { collectPosts } from '../rss/posts'
import { discover, discoverFeed, parseFeed, safeUrl } from '../rss/feeds'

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
const footer = `<head></head><body>
  <a href="https://other.net/rss.xml">External RSS</a>
  <a href="/comments/feed/">Comments</a>
  <a href="/news/rss.xml#top">RSS</a>
  <a href="/news/rss.xml">RSS</a>
  <a href="/updates.atom">Atom</a>
</body>`
expect(discover(footer, base)).toEqual([
  'https://example.org/news/rss.xml',
  'https://example.org/updates.atom'
])
expect(discover(footer + html, base)).toEqual([
  'https://example.org/journal/feed',
  'https://example.org/atom',
  'https://example.org/news/rss.xml'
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
    publisherUrl: 'https://example.org/post?utm_source=rss',
    summary: 'Summary',
    published: '2023-12-06T12:00:00.000Z'
  }
])
expect(parseFeed(rss(item.replace('/post', 'http://example.org/post')), base)[0].url).toBe(
  'https://example.org/post'
)
expect(() => parseFeed(rss(item.replace('/post', 'http://other.org/post')), base)).toThrow()
const publisher = {
  name: 'News',
  url: 'https://example.org/news/',
  topic: 'Engineering Publications'
}
const aggregator = { name: 'HN', url: 'https://news.ycombinator.com/', topic: 'Hacker News' }
const feedUrl = 'https://example.org/news/rss.xml'
const [post] = parseFeed(rss(item), base)
const duplicate = { ...post, url: post.url + '/', title: 'HN submission' }
expect(
  collectPosts(
    [aggregator, { ...publisher, url: base.href }, { ...publisher, feedUrl }],
    { [aggregator.url]: 'hn', [base.href]: feedUrl, [publisher.url]: feedUrl },
    { hn: [duplicate], [feedUrl]: [post] }
  )
).toEqual([{ ...post, source: publisher }])
const wiki = { ...publisher, url: 'https://en.wikibooks.org/wiki/Bash_Shell_Scripting' }
expect(
  discover(
    '<link rel="alternate" type="application/atom+xml" href="/w/index.php?title=Special:RecentChanges&amp;feed=atom">',
    new URL(wiki.url)
  )
).toEqual([])
const inventory = await sites()
const rssSources = await catalogSources()
const platform = rssSources.find((row) => row.url === 'https://dev.to/')!
expect(platform.feedUrl).toBe('https://dev.to/feed')
const authors = rssSources.filter((row) => row.url.startsWith(platform.url) && row !== platform)
expect(authors.length).toBeGreaterThan(0)
for (const author of authors) {
  expect(matchesTopic(['DEV.to'], author)).toBeTrue()
  expect(matchesTopic(['Personal Blogs'], author)).toBeTrue()
}
expect(matchesTopic(['DEV.to'], platform)).toBeTrue()
expect(matchesTopic(['DEV.to'], aggregator)).toBeFalse()
expect(matchesTopic(['DEV.to'], { ...publisher, url: 'https://dev.to.example.org/' })).toBeFalse()
const [author] = authors
const story = { ...post, url: author.url + '/test' }
const links = { [platform.url]: platform.feedUrl!, [author.url]: author.feedUrl! }
for (const entries of [
  { [platform.feedUrl!]: [story], [author.feedUrl!]: [story] },
  { [author.feedUrl!]: [story], [platform.feedUrl!]: [story] }
]) {
  const result = collectPosts([platform, author], links, entries)
  expect(result).toHaveLength(1)
  expect(result[0].source).toMatchObject({ url: author.url, subtopic: author.subtopic })
}
const blog = rssSources.find((source) => source.url === 'https://jvns.ca/')!
expect(blog.topic).toBe('Personal Blogs')
expect(blog.subtopic).toBeTruthy()
expect(
  collectPosts([blog], { [blog.url]: blog.feedUrl! }, { [blog.feedUrl!]: [post] })[0].source
    .subtopic
).toBe(blog.subtopic)
expect(blog.feedUrl).toBe('https://jvns.ca/atom.xml')
expect(
  collectPosts([blog], { [blog.url]: blog.feedUrl! }, { [blog.feedUrl!]: [post] })[0].source.topic
).toBe('Personal Blogs')
for (const url of [wiki.url, 'https://crackmes.one/']) {
  expect(inventory.some((site) => site.url === url)).toBeTrue()
  expect(rssSources.some((source) => source.url === url)).toBeFalse()
}
const account = { ...post, title: 'User:94Adri', summary: 'User account 94Adri was created' }
const edit = { ...account, url: wiki.url + '/edit', summary: 'Updated profile' }
expect(
  collectPosts(
    [wiki, publisher],
    { [wiki.url]: 'wiki', [publisher.url]: feedUrl },
    { wiki: [account, edit], [feedUrl]: [account] }
  )
).toEqual([
  { ...edit, source: wiki },
  { ...account, source: publisher }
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
  atom.replace('<entry>', '<entry xml:base="https://example.org/' + 'a'.repeat(5000) + '/">'),
  atom.replace('href="entry"', 'href="' + 'ş'.repeat(1000) + '"'),
  rss(item.repeat(2049)),
  rss(item.replace('2023', '2099')),
  '<rss><channel>',
  rss(item.replace('/post', 'javascript:evil')),
  '<!DOCTYPE rss>' + rss(item)
])
  expect(() => parseFeed(invalid, base)).toThrow()

expect(
  discover(
    `
  <a href="/articles/editor">Working with Atom</a>
  <a href="/blog/index.xml">Subscribe</a>
  <a href="https://example.net/bad">RSS</a>
  <a href="/api/stream" aria-label="RSS feed"></a>`,
    base,
    '</style.css>; rel=preload, <news>; type="application/atom+xml"; rel="alternate", <https://other.net/x>; rel=alternate; type="application/rss+xml"'
  )
).toEqual([
  'https://example.org/journal/news',
  'https://example.org/blog/index.xml',
  'https://example.org/api/stream'
])

const jsonFeed = JSON.stringify({
  version: 'https://jsonfeed.org/version/1.1',
  title: 'Journal',
  items: [
    {
      id: 'one',
      url: 'https://example.org/articles/news',
      title: 'A practical example',
      date_published: '2025-02-03T00:00:00Z',
      authors: [{ name: 'Author' }],
      content_html: '<p>Summary</p><script>hidden</script>'
    },
    { id: 'unsafe', url: 'javascript:alert(1)', title: 'Unsafe' }
  ]
})
for (const data of [jsonFeed, jsonFeed.replace('version/1.1', 'version/1')]) {
  expect(parseFeed(data, base)).toEqual([
    {
      url: 'https://example.org/articles/news',
      title: 'A practical example',
      published: '2025-02-03T00:00:00.000Z',
      author: 'Author',
      summary: 'Summary'
    }
  ])
}
expect(() => parseFeed('{"title":"Not a feed","items":[]}', base)).toThrow('Unknown JSON Feed')
expect(discover('', base, '</updates>; rel=alternate; type="application/feed+json"')).toEqual([
  'https://example.org/updates'
])

expect(discover('<a href="/stream">Open JSON Feed</a>', base)).toEqual([
  'https://example.org/stream'
])

// Mocked transport has no wall-clock delay. check-pacing.ts exercises the real queue.
const pause = spyOn(Bun, 'sleep').mockResolvedValue(undefined)
const dns = spyOn(Bun.dns, 'lookup').mockResolvedValue([{ address: '8.8.8.8', family: 4, ttl: 60 }])
const request = spyOn(globalThis, 'fetch')
try {
  const page = 'https://example.org/'
  request.mockResolvedValueOnce(new Response(null, { status: 404 }))
  request
    .mockResolvedValueOnce(new Response('<a href="/blog/">Blog</a>'))
    .mockResolvedValueOnce(
      new Response('', {
        headers: { Link: '<updates>; rel="alternate"; type="application/rss+xml"' }
      })
    )
    .mockResolvedValueOnce(new Response(rss(item)))
  expect((await discoverFeed(page, true))?.link).toBe(page + 'blog/updates')
  expect(request).toHaveBeenCalledTimes(4)
  request.mockClear()
  request
    .mockResolvedValueOnce(new Response(''))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(rss(item)))
  expect((await discoverFeed(page + 'research/', false, { misses: 1 }))?.link).toBe(
    page + 'research/index.xml'
  )
  expect(request).toHaveBeenCalledTimes(3)
  request.mockClear()
  request.mockResolvedValueOnce(new Response(''))
  expect(await discoverFeed(page + 'journals/123', false)).toBeUndefined()
  expect(request).toHaveBeenCalledTimes(1)
  request.mockClear()
  request
    .mockResolvedValueOnce(new Response('<a href="/rss">RSS</a>'))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '7200' } }))
  await expect(discoverFeed(page, true)).rejects.toThrow('HTTP 429')
  expect(request).toHaveBeenCalledTimes(2)

  const paths: string[] = []
  request.mockImplementation(
    Object.assign(
      async (address: Parameters<typeof fetch>[0]) => {
        const path = new URL(String(address)).pathname
        paths.push(path)
        if (path === '/landing') return new Response('<a href="/subscribe">Subscribe</a>')
        if (path === '/subscribe')
          return new Response(
            '<html><link rel="alternate" type="application/feed+json" href="/updates"><a href="/updates">RSS</a><a href="/private/feed.json">JSON Feed</a></html>'
          )
        if (path === '/updates') return new Response(jsonFeed)
        if (path === '/collection')
          return new Response(
            `
      <link rel="alternate" type="application/rss+xml" href="/rss.xml">
      <link rel="alternate" type="application/rss+xml" href="/rss.xml#same">
      <link rel="alternate" type="application/rss+xml" href="/private.xml">
      <link rel="alternate" type="application/rss+xml" href="/bad">
      <link rel="alternate" type="application/rss+xml" href="/redirect">
      <link rel="alternate" type="application/rss+xml" href="/hidden?password=secret">
      `,
            { headers: { Link: '</atom.xml>; rel="alternate"; type="application/atom+xml"' } }
          )
        if (path === '/atom.xml') return new Response(atom)
        if (path === '/rss.xml') return new Response(rss(item))
        if (path === '/redirect')
          return new Response(null, { status: 302, headers: { Location: '/private.xml' } })
        if (path === '/limit')
          return new Response('<a href="/limit.xml">RSS</a><a href="/later.xml">RSS</a>')
        if (path === '/limit.xml') return new Response(null, { status: 429 })
        return new Response('<html></html>')
      },
      { preconnect: fetch.preconnect }
    )
  )
  const handler = inspector(async () => parseRobots('User-agent: *\nDisallow: /private'))
  async function inspect(path: string, discover = true) {
    const response = await handler(
      new Request('http://worker/inspect', {
        method: 'POST',
        headers: discover ? { 'x-discover-feeds': '1' } : {},
        body: 'https://discover.example.org' + path
      })
    )
    return ((await response.json()) as import('../../shared/inspection').Inspection).discovery
  }
  expect(await inspect('/collection', false)).toBeUndefined()
  expect((await inspect('/private.xml'))?.state).toBe('blocked')
  expect(paths).toEqual([])
  const found = await inspect('/collection')
  expect(found?.feeds.map((f) => [new URL(f.url).pathname, f.format, f.access, f.status])).toEqual([
    ['/atom.xml', 'Atom', 'allowed', 'verified'],
    ['/rss.xml', 'RSS', 'allowed', 'verified'],
    ['/private.xml', 'RSS', 'blocked', 'linked'],
    ['/bad', 'RSS', 'allowed', 'invalid'],
    ['/redirect', 'RSS', 'blocked', 'linked']
  ])
  expect(await inspect('/collection')).toEqual(found)
  expect(paths).toEqual(['/collection', '/atom.xml', '/rss.xml', '/bad', '/redirect'])
  expect((await inspect('/atom.xml'))?.feeds[0]?.format).toBe('Atom')
  expect(await inspect('/empty')).toEqual({ state: 'complete', feeds: [] })
  expect((await inspect('/'))?.feeds.map((f) => f.format)).toEqual(['RSS', 'Atom'])
  const nested = await inspect('/landing')
  expect(nested?.pages).toEqual(['https://discover.example.org/subscribe'])
  expect(nested?.feeds.map((f) => [f.format, f.access, f.status])).toEqual([
    ['JSON Feed', 'allowed', 'verified'],
    [undefined, 'blocked', 'linked']
  ])
  expect(paths.slice(-3)).toEqual(['/landing', '/subscribe', '/updates'])
  expect((await inspect('/updates'))?.feeds[0]?.format).toBe('JSON Feed')
  expect((await discoverFeed('https://journal.example.org/landing', false))?.link).toBe(
    'https://journal.example.org/updates'
  )
  expect((await inspect('/limit'))?.state).toBe('partial')
  expect(paths.at(-1)).toBe('/limit.xml')
} finally {
  request.mockRestore()
  dns.mockRestore()
  pause.mockRestore()
}

console.log('Verified RSS, Atom and JSON Feed parsing and feed URL validation.')
