import { expect } from 'bun:test'
import { catalogSources, sites } from '../catalog'
import { parseFeed } from '../rss/feeds'
import { datedPosts, sectionLinks } from '../rss/indexes'
import { rules } from '../rss/rules'
const iceberg = 'https://iceberg.apache.org/blog/'
const icebergPosts = (html: string) =>
  datedPosts(html, iceberg, rules.adapters.get(iceberg)!.datedIndex!)
const engineeringLinks = (html: string) =>
  sectionLinks(html, rules.pins.get('https://discord.com/blog/')!.sectionIndex!)
import { collectPosts } from '../rss/posts'

const rows = await catalogSources()
const vet = 'https://www.vetboss.com/'
expect((await sites()).find((s) => s.url === vet)?.topic).toBe('Courses & Certifications')
expect(rows.some((s) => s.url === vet)).toBeFalse()
const pin = (url: string) => rows.find((row) => row.url === url)?.feedUrl
expect(pin('https://engineering.mercari.com/en/')).toBe(
  'https://engineering.mercari.com/en/blog/feed.xml'
)
expect(pin('https://publications.rwth-aachen.de/')).toEndWith('?cc=120000')
expect(pin('https://uwspace.uwaterloo.ca/')).toContain('scope=c003cff0-48b4-4ae1-a201-792bee6fcfa5')
expect(pin(iceberg)).toBe(iceberg)

const rss = (items: string) => '<rss><channel>' + items + '</channel></rss>'
const entry = (url: string, title = 'Post', body = '') =>
  '<item><title>' + title + '</title><link>' + url + '</link>' + body + '</item>'
const parse = (host: string, items: string) =>
  parseFeed(rss(items), new URL('https://' + host + '/feed'))
const wired = Array.from({ length: 24 }, (_, i) =>
  entry('/story/shop-' + i + '-promo-codes/')
).join('')
expect(
  parse(
    'www.wired.com',
    wired +
      entry('/story/shop-coupon-code/') +
      entry('/story/sale/', 'Sale', '<category>Gear / Deals</category>') +
      entry('/story/security/') +
      entry('/story/scam-alert/', 'WhatsApp', '<category>Gear / How To and Advice</category>')
  ).map((x) => x.url)
).toEqual(['https://www.wired.com/story/security/', 'https://www.wired.com/story/scam-alert/'])
expect(parse('example.org', entry('/story/shop-promo-code/'))).toHaveLength(1)
expect(parse('www.wired.com', entry('/story/how-promo-codes-work/'))).toHaveLength(1)
expect(parse('example.org', entry('/$SITE_URL/path'))).toEqual([])
expect(
  parse('css-tricks.com', entry('/css', 'Styling &lt;audio&gt; and &lt;video&gt;'))[0].title
).toBe('Styling <audio> and <video>')
expect(
  parse(
    'www.pewresearch.org',
    entry('/social-trends/test', 'Family') +
      entry('/short-reads/q', 'AI summaries') +
      entry('/journalism/q', 'News', '<category>Online Search</category>')
  )
).toHaveLength(2)
expect(
  parse(
    'www.researchsquare.com',
    entry('/a', 'Population survey') +
      entry(
        '/b',
        'Support vector machines',
        '<description>An article created on 2026-01-01</description><abstract>Methods</abstract>'
      )
  )[0].summary
).toBe('Methods')
expect(
  parse(
    'example.org',
    entry(
      '/a',
      'Paper',
      '<description>dc.title: ' +
        'x'.repeat(300) +
        ' dc.contributor.author: Ann dc.description.abstract: Findings dc.date: 2026</description>'
    )
  )[0].summary
).toBe('Findings')
const links = engineeringLinks(
  '<a href="/blog/engineering">Release</a><a href="https://example.org/blog/no">No</a>'
)
expect(
  parseFeed(
    rss(entry('/blog/engineering') + entry('/blog/offer')),
    new URL('https://discord.com/blog/rss.xml'),
    links
  )
).toHaveLength(1)
expect(
  icebergPosts(
    '<article><time datetime="2024-01-02 00:00:00+00:00"></time><h2><a href="release/">Version 2</a></h2></article>'
  )[0]
).toMatchObject({ published: '2024-01-02T00:00:00.000Z', url: iceberg + 'release/' })
expect(() =>
  icebergPosts(
    '<article><time datetime="2024-01-02"></time><h2><a href="https://example.org/blog/test/">Test</a></h2></article>'
  )
).toThrow()

const metadata =
  'Article URL: https://example.org/a Comments URL: https://news.ycombinator.com/item?id=123 Points: 2 # Comments: 0'
const hn = parse(
  'hnrss.org',
  entry('/a', 'Question', '<description>' + metadata + '</description>') +
    entry('/b', 'Ask', '<description>Real question. ' + metadata + '</description>')
)
expect(hn[0]).toMatchObject({ summary: '', discussion: { id: 123, points: 2, comments: 0 } })
expect(hn[1].summary).toBe('Real question.')
expect(
  parse(
    'news.ycombinator.com',
    entry(
      '/a',
      'HN',
      '<description>Comments</description><comments>https://news.ycombinator.com/item?id=42</comments>'
    )
  )[0]
).toMatchObject({ summary: '', discussion: { id: 42 } })
expect(
  parse('example.org', entry('/a', 'Other', '<description>Comments</description>'))[0].summary
).toBe('Comments')
expect(
  parse(
    'dev.to',
    entry(
      '/a',
      'Dev',
      '<description>--- title: X description: Y --- Text --- example</description>'
    )
  )[0].summary
).toBe('Text --- example')
expect(
  parse(
    'research.google',
    entry('/a', 'News', '<description>Algorithms &amp; Theory</description>')
  )[0]
).toMatchObject({ tag: 'Algorithms & Theory', summary: '' })

function collect(url: string, ...urls: string[]) {
  const source = { url, name: 'Exercise', topic: 'Practice' }
  return collectPosts(
    [source],
    { [url]: 'feed' },
    { feed: urls.map((url) => ({ url, title: 'Task', summary: 'Task', published: null })) }
  )
}
expect(
  collect(
    'https://devops-daily.com/games/sql-terminal-simulator',
    'https://devops-daily.com/posts/linux'
  )[0].source
).toEqual({
  url: 'https://devops-daily.com/',
  name: 'DevOps Daily',
  topic: 'Engineering Publications'
})
expect(
  collect(
    'https://realpython.com/quizzes/',
    'https://realpython.com/quizzes/time/',
    'https://realpython.com/podcasts/rpp/1/'
  ).map((p) => p.source.name)
).toEqual(['Exercise', 'Real Python'])
expect(
  collect(
    'https://example.org/doku.php?id=course',
    'https://example.org/doku.php?id=other',
    'https://example.org/doku.php?id=course&rev=1'
  )
).toHaveLength(1)
expect(
  parse(
    'berthub.eu',
    entry('/a', 'Dit was een verhaal voor onze lezers') +
      entry('/b', 'Networking with Jan van der Meer')
  )
).toHaveLength(1)
expect(
  parse(
    'www.sqlskills.com',
    entry('/a', 'Black Friday sale') + entry('/b', 'Scaling SQL Server for Black Friday')
  )
).toHaveLength(1)
expect(parse('journals.tubitak.gov.tr', entry('/issue', 'Cover and Contents'))[0].tag).toBe(
  'Issue contents'
)
expect(
  collect('https://rosettacode.org/', 'https://rosettacode.org/wiki/Code?diff=2&sig=value')[0].url
).toEndWith('?diff=2&sig=value')
const journal = '/index.php/jair/article/view/'
expect(
  collect(
    'https://jair.org/',
    'https://www.jair.org' + journal + '1',
    'https://jair.org' + journal + '1',
    'https://jair.org' + journal + '2'
  ).map((p) => p.url)
).toEqual(['https://jair.org' + journal + '1', 'https://jair.org' + journal + '2'])
expect(
  collect('https://example.org/', 'https://example.org/a', 'https://www.example.org/a')
).toHaveLength(2)
const task = 'https://rosettacode.org/wiki/Test'
expect(
  collect(
    'https://rosettacode.org/',
    task + '?diff=1&oldid=0',
    task + '?diff=2&oldid=1',
    task + '2?diff=3'
  ).map((p) => p.url)
).toEqual([task, task + '2'])
console.log(
  'Verified scoped feeds, publisher attribution, dates, summaries and article identities.'
)
