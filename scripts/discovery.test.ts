import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import {
  parseQuery,
  articleTypes,
  facetTokens,
  articlesOnly,
  resourceEvidence,
  textMatches
} from '../shared/discovery'
import type { Post } from '../shared/rss/posts'
import type { Entry } from '../shared/resources'
import { current } from '../shared/rss/publication'
import { discoveryFixture } from '../worker/tests/discovery-fixture'
import { openRuntime } from '../worker/runtime'
import { buildFeed, removeUnpublishedArticles } from '../worker/rss/search-index'
import { findArticles, findResources } from '../web/app/discovery/search'
import { buildCatalog } from '../web/app/search-db/build'
import { localResults, postKey } from '../web/app/discovery/library'
import { initial } from '../web/app/profile/local'
import { activity, validVisit, visitGap, publishedSince } from '../web/app/discovery/visits'
import { dashboard, type Brief } from '../web/app/discovery/brief'
import { eligibleArticle, filterSaved, sampleArticle } from '../web/app/discovery/picker'
import { defaults } from '../web/app/rss/filters'
import { storyGroups, visibleKeys, type FeedKey } from '../web/app/rss/story-view'
import { storyMembership } from '../shared/rss/stories'
import { calendarData, calendarDay } from '../web/app/discovery/calendar-data'
import { matchingTools } from '../web/app/discovery/tool-search'
import { tools } from '../web/app/tools/registry'

test('the palette finds every tool by ID and name and respects discovery filters', () => {
  for (const tool of tools) {
    expect(matchingTools(tool[0])[0]).toBe(tool)
    expect(matchingTools(tool[1])).toContain(tool)
  }
  for (const [query, id] of [
    ['epoch', 'timestamp'],
    ['base64', 'base64'],
    ['JSON repair', 'json-repair'],
    ['merge pdf', 'pdf-merge'],
    ['qr code', 'qr'],
    ['prettify', 'json']
  ] as const) {
    expect(matchingTools(query)[0]?.[0]).toBe(id)
  }
  expect(matchingTools('"JSON formatter"').map((t) => t[0])).toEqual(['json'])
  expect(matchingTools('validate JSON').some((t) => t[0] === 'json')).toBeTrue()
  for (const filter of [
    'is:saved',
    'is:following',
    'is:unread',
    'type:benchmark',
    'site:example.com',
    'after:2026-02-01',
    'unknown:value'
  ]) {
    expect(matchingTools('json ' + filter)).toEqual([])
  }
})

const now = Date.parse('2026-12-29T00:10:00Z')
const day = 86400000
const source = { name: 'Julia Evans', url: 'https://jvns.ca/', topic: 'Personal Blogs' }
function post(n: number, title: string, extra: Partial<Post> = {}): Post {
  return {
    url: 'https://jvns.ca/post/' + n,
    title,
    published: new Date(now - n * 60000).toISOString(),
    source,
    summary: '',
    ...extra
  }
}
const entries = [
  post(1, 'PostgreSQL indexing benchmark', { author: 'Julia Evans' }),
  post(2, 'PostgreSQL indexing tutorial', { summary: 'We use a benchmark' }),
  post(3, 'Redis distributed locks', { url: 'https://old.dev.to/someone/x' }),
  post(4, 'Redis distributed locks', { url: 'https://notdev.to/1' }),
  post(5, 'Go memory leak postmortem'),
  post(6, 'Docker networking', {
    source: { name: 'Company', url: 'https://example.org/', topic: 'Engineering Publications' }
  }),
  post(7, 'Docker networking'),
  post(8, 'A transactional outbox in TypeScript', { author: "Sam O'Connor" }),
  post(9, 'A transactional queue and an outbox in TypeScript'),
  post(10, 'A transactional outbox in C#'),
  post(11, 'The TypeScript transactional', { summary: 'Outbox' }),
  post(12, 'A different outbox in C++ with Kubernetes', { published: '2026-12-27T00:00:00Z' }),
  post(13, 'Will this go faster?', { summary: 'We can go a long way.' }),
  post(14, 'Hosted site', {
    source: { ...source, url: 'https://dev.to/user' },
    url: 'https://dev.to/user/x'
  }),
  post(15, 'A shared domain', {
    url: 'https://link.example.org/',
    publisherUrl: 'https://dev.to/author/go'
  }),
  post(16, 'An excluded excerpt', { summary: 'restrictedxyz TypeScript', webOnly: true }),
  post(17, 'Current feed infrastructure', { summary: 'New app for .NET or asp.net' }),
  post(18, 'Case study', { source: { ...source, name: 'Tricky transaction', topic: 'outbox' } })
]
function withFeed(rows: Post[], run: (db: ReturnType<typeof openRuntime>) => void) {
  const root = mkdtempSync(tmpdir() + '/csbuddy-discovery-')
  const db = openRuntime(root)
  try {
    db.run('INSERT INTO publications(slot,version,manifest,facets) VALUES(1,?,?,?)', [
      'v1',
      JSON.stringify({
        version: 'v1',
        updated: new Date(now).toISOString(),
        initial: [],
        count: rows.length
      }),
      '[]'
    ])
    buildFeed(db, rows, 1)
    run(db)
  } finally {
    db.close()
    rmSync(root, { recursive: true, force: true })
  }
}

test('the walkthrough uses real worker publication and searchable story membership', () => {
  const root = mkdtempSync(tmpdir() + '/csbuddy-walkthrough-')
  try {
    discoveryFixture(root, now)
    expect(() => discoveryFixture(root, now)).toThrow(/unused/)
    const db = openRuntime(root)
    try {
      const active = current(db)
      expect(active.count).toBe(21)
      for (const [q, count] of [
        ['postgresql indexing type:benchmark', 1],
        ['redis distributed locks -site:dev.to', 1],
        ['go memory leak type:postmortem', 1],
        ['docker networking source:personal-blog', 1],
        ['"transactional outbox" language:typescript', 2]
      ] as const)
        expect(findArticles(db, parseQuery(q), 0, 5, active.version, now).total, q).toBe(count)
      expect(
        db.query("SELECT count(*) FROM rss_story_members WHERE reason='byline'").values()
      ).toEqual([[2]])
      expect(db.query('PRAGMA foreign_key_check').values()).toEqual([])
    } finally {
      db.close()
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('one parser bounds Unicode input, treats literal URLs safely and separates public and device terms', () => {
  const exact = '𐐀'.repeat(200)
  expect(parseQuery(' ' + exact + ' ').text).toBe(exact)
  for (const text of [
    exact + 'x',
    'x '.repeat(33),
    '""',
    '"unfinished',
    'what"if"',
    'foo:bar',
    'site:',
    '-site:dev.to/post',
    'site:user@domain.com',
    'site:bad..com',
    'site:x.?',
    'site:.dev.to',
    'site:example.org:443',
    'type:news',
    'language:english',
    'tech:xyz123',
    'is:muted',
    'source:blog',
    'before:2026-02-29',
    'after:2026-13-30',
    'after:2020-01-01 before:2020-01-01',
    'before:2025-01-01 after:2026-01-01',
    'before:2027-01-01 before:2028-01-01'
  ])
    expect(() => parseQuery(text)).toThrow()
  expect(parseQuery('https://www.example.org/a?b=c#d').text).toContain('https://')
  expect(parseQuery('author:"Çiğdem Şen"').facets.author).toEqual(['cigdem sen'])
  expect(parseQuery('"type:benchmark"').phrases).toEqual(['type benchmark'])
  expect(parseQuery('site:example.com site:example.com site:test.com').facets.site).toEqual([
    'example.com',
    'test.com'
  ])
  expect(parseQuery('is:saved is:following is:unread is:independent "cache"').publicQuery).toBe(
    'is:independent "cache"'
  )
  expect(parseQuery('is:unread').publicQuery).toBe('')
  expect(parseQuery('tech:k8s tech:postgres language:c++').facets.tech).toEqual([
    'kubernetes',
    'postgresql'
  ])
  expect(textMatches(parseQuery('Java'), ['JavaScript'], true)).toBe(false)
  expect(textMatches(parseQuery('Go'), ['Godot'], true)).toBe(false)
  expect(textMatches(parseQuery('Go'), ['Golang'], true)).toBe(true)
  expect(textMatches(parseQuery('Docker'), ['Dockerized environments'], true)).toBe(true)
  expect(
    facetTokens({
      title: 'An unrelated article',
      url: source.url,
      article: true,
      subtopic: 'PostgreSQL'
    })
  ).not.toContain('tech:postgresql')
  expect(parseQuery('language:ts').facets.programmingLanguage).toEqual(['typescript'])
  for (const title of [
    'Go home',
    'Go Faster Today',
    'Go beyond SQL',
    'Go get started',
    'Ready, set, go!'
  ])
    expect(facetTokens({ title, url: source.url })).not.toContain('language:go')
  for (const title of [
    'Go 1.26 release',
    'Designing with Go',
    'Golang tips',
    'Go compiler internals'
  ])
    expect(facetTokens({ title, url: source.url })).toContain('language:go')
  expect(parseQuery('after:2024-02-29').publishedFrom).toBe(Date.parse('2024-02-29'))
  expect(textMatches(parseQuery('"k8s"'), ['Kubernetes'])).toBe(false)
  expect(textMatches(parseQuery('"distributed lock"'), ['distributed locks'])).toBe(false)
  expect(textMatches(parseQuery('"distributed lock"'), ['distributed', 'lock'])).toBe(false)
})

test('public SQLite and saved article predicates agree on the five examples, literals and missing fields', () => {
  withFeed(entries, (db) => {
    const cases: [string, number[]][] = [
      ['postgresql indexing type:benchmark', [1]],
      ['redis distributed locks -site:dev.to', [4]],
      ['go memory leak type:postmortem', [5]],
      ['docker networking source:personal-blog', [7]],
      ['"transactional outbox" language:typescript', [8]],
      ['language:c#', [10]],
      ['tech:c++', [12]],
      ['tech:.NET', [17]],
      ['tech:k8s', [12]],
      ['tech:Go', [5]],
      ['site:dev.to', [3, 14, 15]],
      ['site:old.dev.to -site:dev.to', []],
      ['site:notdev.to site:dev.to -site:old.dev.to', [4, 14, 15]],
      ['author:"julia evans"', [1]],
      ['author:"Sam O\'Connor"', [8]],
      ['author:unknown', []],
      ['type:benchmark type:postmortem', [1, 5]],
      ['"transaction outbox"', []],
      ['restrictedxyz', []],
      ['is:independent site:dev.to', []],
      ['is:independent docker', [7]],
      ['source:personal-blog site:dev.to', [3, 14, 15]],
      ['before:2026-12-28 after:2026-12-27', [12]],
      ['after:2026-12-29', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
      ['https://notdev.to/1', [4]],
      ['"k8s"', []],
      ['"kubernetes"', [12]],
      ['k8s', [12]],
      ['"C++"', [12]],
      ['"C#"', [10]]
    ]
    for (const [input, numbers] of cases) {
      const query = parseQuery(input)
      const pub = findArticles(db, query, 0, 72, 'v1', now)
      const local = localResults(query, {
        posts: entries,
        read: new Set(),
        prefs: initial,
        snapshots: {},
        saved: []
      })
      const wanted = numbers.map((n) => entries[n - 1].url).sort()
      expect({ input, urls: pub.rows.map((p) => p.url).sort() }).toEqual({ input, urls: wanted })
      expect({ input, urls: local.map((h) => h.post!.url).sort() }).toEqual({ input, urls: wanted })
      expect(pub.total).toBe(numbers.length)
    }
    const all = findArticles(db, parseQuery(''), 0, 72, 'v1', now)
    expect(all.rows[15].summary).toBe('')
    expect(all.rows[15].webOnly).toBeUndefined()
    const first = findArticles(db, parseQuery('source:personal-blog'), 0, 4, 'v1', now)
    const second = findArticles(db, parseQuery('source:personal-blog'), first.next!, 72, 'v1', now)
    expect(new Set([...first.rows, ...second.rows].map((p) => p.url)).size).toBe(first.total)
    expect(second.next).toBeNull()
  })
})

test('resource relevance and facets use source classification, exact fields and never infer a byline', () => {
  const resource = (name: string, url: string, description: string): Entry => ({
    name,
    url,
    description,
    topic: 'Personal Blogs',
    slug: name,
    price: 'free',
    category: 'articles-research',
    addedAt: '2026-12-10T00:09:41Z'
  })
  const rows = [
    resource('Python indexing', 'https://jvns.ca/', 'Go memory benchmarks'),
    resource('C++ indexing', 'https://dev.to/example', 'Go to the park'),
    resource('C#', 'https://a.example.org/', 'A transactional outbox in TypeScript')
  ]
  const db = buildCatalog(undefined, [{ page: 1, collection: { base: '/', rows } }])
  try {
    const search = (q: string) =>
      findResources(db, parseQuery(q), 0, 5, 'v1').rows.map((r) => r.url)
    expect(search('is:independent')).toEqual([rows[0].url])
    expect(search('site:example.org language:c#')).toEqual([rows[2].url])
    expect(search('source:personal-blog indexing -site:dev.to')).toEqual([rows[0].url])
    expect(search('tech:go')).toEqual([rows[0].url])
    expect(search('"transactional outbox" language:typescript')).toEqual([rows[2].url])
    expect(search('"indexing go"')).toEqual([])
    expect(search('C++')).toEqual([rows[1].url])
    expect(facetTokens(resourceEvidence(rows[0])).some((v) => v.startsWith('author:'))).toBe(false)
    for (const q of [
      'author:Julia',
      'type:benchmark',
      'before:2026-12-20',
      'is:unread',
      'is:following'
    ])
      expect(articlesOnly(parseQuery(q))).toBe(true)
  } finally {
    db.close()
  }
})

test('Library searches expired links, notes, collections, bookmarks and follows locally', () => {
  const old = post(1, 'Outside the public window', {
    expiresAt: now - day,
    published: '2020-01-01T00:00:00Z',
    author: 'Ada'
  })
  const pref = {
    ...initial,
    bylines: ['Ada · ' + source.url],
    notes: { [old.url]: { name: old.title, body: 'private exact phrase', at: now } },
    collections: [{ name: 'My collection', urls: [old.url] }],
    items: { [old.url]: { name: old.title, url: old.url, kind: 'post' as const } },
    custom: [
      {
        name: 'Personal link',
        description: 'favorite text',
        kind: 'link' as const,
        url: 'https://example.com/',
        at: now
      }
    ]
  }
  const library = {
    prefs: pref,
    saved: ['https://example.com/'],
    snapshots: {},
    posts: [old, { ...old, url: old.url + '?utm_medium=test' }],
    read: new Set<string>()
  }
  const local = (q: string) => localResults(parseQuery(q), library)
  expect(local('is:following is:unread is:saved')).toHaveLength(1)
  expect(local('is:saved before:2021-01-01')[0].context).toContain('Saved copy of link')
  expect(local('is:saved before:2021-01-01')[0].href).toBe(old.url)
  expect(local('"private exact"')[0].note).toContain('phrase')
  expect(local('Personal')[0].context).toBe('Personal link')
  expect(local('collection')[0].context).toContain('Collection')
  expect(local('is:saved')).toHaveLength(2)
  expect(local('is:saved "private exact"')).toHaveLength(0)
  library.read.add(old.url)
  library.read.add(old.url + '?utm_medium=test')
  expect(local('is:unread')).toHaveLength(0)
  pref.muted = [source.url]
  expect(local('is:following')).toHaveLength(0)
  expect(local('is:saved before:2021-01-01')).toHaveLength(1)
  expect(postKey(old.url)).toBe(postKey(old.url + '?utm_source=news'))
  pref.queue = [
    {
      url: 'https://queue.example.net/1',
      title: 'Unfinished TypeScript benchmark',
      publisher: 'Example',
      queuedAt: now
    }
  ]
  expect(local('Unfinished language:typescript is:unread')[0].queued).toEqual(pref.queue[0])
  expect(local('Unfinished is:saved')).toHaveLength(0)
  expect(local('Unfinished after:2020-01-01')).toHaveLength(0)
  expect(local('Unfinished author:Ada')).toHaveLength(0)
  expect(local('Unfinished is:following')).toHaveLength(0)
  library.read.add(pref.queue[0].url)
  expect(local('Unfinished is:unread')).toHaveLength(0)
})

test('visit boundaries stay frozen across refresh, inactivity, hidden time and backward clocks', () => {
  const first = activity(undefined, now)
  expect(validVisit(first)).toBe(true)
  expect(validVisit({ start: 1, last: 0 })).toBe(false)
  expect(validVisit({ start: 1, last: now, previous: 2 })).toBe(false)
  expect(publishedSince(first, now)).toBe(false)
  const early = activity(first, now + 29 * 60000)
  expect(early.start).toBe(now)
  const next = activity(early, early.last + visitGap)
  const other = activity(next, next.start + 100)
  expect(other.previous).toBe(early.last)
  expect(other.start).toBe(next.start)
  expect(publishedSince(other, early.last)).toBe(false)
  expect(publishedSince(other, early.last + 1)).toBe(true)
  expect(publishedSince(other, next.start)).toBe(true)
  expect(publishedSince(other, next.start + 1)).toBe(false)
  expect(activity(first, now + 31 * 60000).previous).toBe(now)
  expect(activity(first, now + 45 * day).previous).toBe(now)
  expect(activity(first, now - 60000)).toEqual({ start: now - 60000, last: now - 60000 })
})

test('seeded random picker samples sources before posts and refuses excluded or unreadable candidates', () => {
  const other = post(101, 'From another source', { source: { ...source, url: 'https://new.dev/' } })
  const rows = [...entries.slice(0, 3), other]
  const samples = [0.51, 0.1]
  expect(
    sampleArticle(
      rows,
      () => true,
      () => samples.shift()!
    )
  ).toEqual(other)
  const prefs = {
    ...initial,
    queue: [{ url: entries[2].url, publisher: 'p', title: 'Q', queuedAt: now }],
    hidden: [entries[3].url],
    words: ['networking'],
    quietBylines: ["Sam O'Connor · " + source.url],
    muted: [other.source.url],
    domains: ['dev.to'],
    snoozed: { 'https://example.org/': now + 1 }
  }
  const eligible = eligibleArticle(prefs, [entries[0].url], [entries[1].url], now)
  for (const row of [
    ...entries.slice(0, 4),
    entries[5],
    entries[6],
    entries[7],
    entries[13],
    other,
    post(55, 'x', { expiresAt: now }),
    post(56, 'x', { kind: 'resource' })
  ])
    expect(eligible(row)).toBe(false)
  expect(eligible(entries[4])).toBe(true)
  expect(sampleArticle([], eligible)).toBeUndefined()
  expect(sampleArticle(rows, eligible)).toBeUndefined()
  expect(
    filterSaved(entries, { ...defaults, sources: [source.url], query: 'postgresql' }, '')
  ).toHaveLength(2)
})

test('daily suggestions avoid familiar URLs and grouped copies, counters stay independent of reads', () => {
  const queue = [{ url: entries[0].url, publisher: 'p', title: 'queued', queuedAt: now }]
  const data: Brief = {
    version: 'test',
    updated: '',
    unavailable: false,
    suggestions: [
      {
        title: 'Practice',
        options: [source.url, 'https://lab.example.org/'].map((url) => ({
          url,
          href: '/',
          name: 'Lab',
          topic: 'Practice',
          addedAt: ''
        }))
      }
    ],
    posts: entries.slice(0, 6).map((p, i) => ({ ...p, story: i < 2 ? 1 : undefined })),
    resources: [
      {
        url: 'https://example.org/',
        href: '/',
        topic: 'Practice',
        addedAt: new Date(now - 1).toISOString(),
        name: 'Lab'
      }
    ],
    nextResources: 1,
    nextPosts: null
  }
  const delta = { start: now, last: now, previous: now - day }
  const model = dashboard(
    data,
    { ...initial, follows: [source.url], queue },
    [entries[2].url],
    delta,
    7,
    true,
    now,
    [],
    [],
    true
  )
  expect(model.today.map((r) => r.item.url)).toEqual([
    entries[0].url,
    entries[3].url,
    entries[4].url
  ])
  expect(model.picks[0].card.url).toBe('https://lab.example.org/')
  expect(model.unread).toHaveLength(5)
  expect(model.published).toHaveLength(6)
  expect(model.added).toHaveLength(1)
  expect(model.partialResources).toBe(true)
  const paper = post(77, 'Evaluation of a new query planner', {
    url: 'https://papers.example/abs/2612.10002',
    source: { name: 'Research series', url: 'https://papers.example/', topic: 'Research Archives' }
  })
  const scholarly: Brief = {
    ...data,
    posts: [...data.posts, paper],
    suggestions: [{ title: 'Research', options: [data.resources[0]] }]
  }
  const weekly = (read: string[]) =>
    dashboard(
      scholarly,
      { ...initial, follows: [source.url] },
      read,
      delta,
      7,
      true,
      now,
      [],
      [],
      true
    )
  expect(weekly([]).picks[0].post?.url).toBe(paper.url)
  expect(weekly([paper.url]).picks[0].post).toBeUndefined()
  expect(weekly([paper.url]).picks[0].card.url).toBe(data.resources[0].url)
  expect(
    dashboard(undefined, { ...initial, queue }, [], delta, 7, false, now, [], [], true).today
  ).toHaveLength(1)
})

// Labeled examples are synthetic regression fixtures, not estimates of live precision.
const labels = {
  benchmark: {
    yes: [
      'PostgreSQL indexing benchmark',
      'Comparing caches with benchmarks',
      'Benchmarking SQLite WAL on mobile',
      'Throughput comparison of six HTTP clients',
      'A Redis load test results recap',
      'Go allocator performance comparison',
      'Rust and C++ compiler benchmarks',
      'Benchmarking LSM compaction under load',
      'Docker bridge latency benchmark',
      'Vectorized queries benchmark on ARM64',
      'A ray tracing benchmark on Mesa',
      'SR-IOV throughput comparison',
      'Load test results from the London region',
      'HTTP/2 performance comparison',
      'Benchmarking storage on Kubernetes',
      'S3 upload benchmarks',
      'A reproducible Python startup benchmark',
      'Benchmarking distance on typed arrays',
      'A synthetic database workload benchmark',
      'Benchmark results for ARM servers'
    ],
    no: [
      'How to write a benchmark',
      'A guide to database benchmarks',
      'Our benchmarking framework',
      'Benchmark tools for Go',
      'Why your benchmarks are misleading',
      'New benchmarking toolkit',
      'A tutorial on throughput comparison',
      'Introduction to benchmarking',
      'Benchmark pitfalls',
      'Tips for benchmarking Redis',
      'Time complexity of a hash join',
      'Design of a load test',
      'A reproducible case study',
      'Understanding throughput and latency',
      'A comparison of SQL dialects',
      'Building a benchmark suite',
      'Setting up a benchmarking lab',
      'What is a benchmark?',
      'Profiling PostgreSQL',
      'Benchmark-driven development handbook'
    ]
  },
  postmortem: {
    yes: [
      'Go memory leak postmortem',
      'Post-mortem of a retry storm',
      'Incident report for March 14',
      'An outage retrospective',
      'A Redis incident analysis',
      'Post-incident review of scheduler delays',
      'Postmortem of our billing outage',
      'Root cause analysis of a runaway cache',
      'Post mortem on the CDN outage',
      '2025 DNS outage report',
      'Outage analysis for the Mumbai cluster',
      'Incident retrospective on broken sessions',
      'A postmortem on data loss',
      'Postmortem of a Kubernetes upgrade',
      'An incident report about split brain',
      'Incident analysis for the runaway job',
      'Linux kernel panic post-mortem',
      'Worker queue failure postmortem',
      'Outage analysis of a regional failover',
      '2026-07-04 Post incident review'
    ],
    no: [
      'How to write a postmortem',
      'Incident report template',
      'Tips for incident retrospectives',
      'A guide to root cause analysis',
      'Post-mortem checklist',
      'Postmortem tutorial',
      'Writing a better outage report',
      'What is a postmortem?',
      'How to run a post-incident review',
      'An outage report template',
      'How distributed retries work',
      'Memory leak debugging',
      'Preventing a disk outage',
      'Development retrospective',
      'Releasing the incident bot',
      'Three steps to root cause analysis',
      'Postmortem formats for teams',
      'Understanding client timeouts',
      'Fixing DNS in production',
      'Building an alert pipeline'
    ]
  }
}
test('evaluate benchmark and postmortem labels separately on positive and confusing negative headlines', () => {
  for (const [type, { yes, no }] of Object.entries(labels)) {
    const matches = (title: string) => articleTypes(title).includes(type)
    const tp = yes.filter(matches).length,
      fp = no.filter(matches).length
    console.log('Headline fixtures', type, { tp, fp, fn: yes.length - tp, tn: no.length - fp })
    expect(yes.length).toBeGreaterThanOrEqual(20)
    expect(no.length).toBeGreaterThanOrEqual(20)
    expect(tp).toBeGreaterThanOrEqual(18)
    expect(tp / (tp + fp)).toBeGreaterThanOrEqual(0.9)
  }
})

test('50 syndicated pairs and 50 confusing pairs, including unrelated coverage of a shared release', () => {
  const topics = [
    'low latency HTTP requests',
    'tuning autovacuum in PostgreSQL',
    'machine learning on the edge',
    'writing readable Rust macros',
    'reducing retries in Kafka',
    'time zone tests in Go',
    'browser layout and accessibility',
    'optimizing mobile app startup',
    'a failed upgrade to Linux 7',
    'transactional outbox delivery'
  ]
  const lead =
    'When we moved our busiest workers to a smaller pool, long running requests began starving other queues and we wanted to know why.'
  const origin = { ...source, url: 'https://other.org/', name: 'Other publisher' }
  const positive: [Post, Post][] = [],
    negative: [Post, Post][] = []
  for (const [n, topic] of topics.entries()) {
    const title = 'What we learned about ' + topic
    const a = post(n, title, { author: 'Ada Author', summary: lead })
    const b = post(n + 1, title, {
      source: origin,
      url: origin.url + n,
      summary: lead,
      author: a.author
    })
    positive.push(
      [a, b],
      [
        a,
        { ...b, publisherUrl: a.url + '?utm_medium=feed', summary: '', title: 'Edited headline' }
      ],
      [a, { ...b, publisherUrl: a.url + '#comment', author: undefined }],
      [a, { ...b, title: title.toUpperCase() + '!', summary: lead + ' Additional text.' }],
      // Real copies with insufficient safe evidence must stay apart.
      [a, { ...b, webOnly: true }]
    )
    negative.push(
      [a, { ...b, author: 'Ben Author' }],
      [
        a,
        {
          ...b,
          summary:
            'A completely different analysis of this problem, offering specific benchmarks and detailed charts.'
        }
      ],
      [a, { ...b, published: new Date(now - 20 * day).toISOString() }],
      [
        { ...a, title: 'Release ' + n + '.0' },
        { ...b, title: 'Release ' + n + '.0' }
      ],
      [
        { ...a, author: 'staff' },
        { ...b, author: 'staff' }
      ]
    )
  }
  const grouped = (pair: [Post, Post]) => storyMembership(pair).length === 2
  const tp = positive.filter(grouped).length,
    fp = negative.filter(grouped).length
  console.log('Syndication fixtures', {
    tp,
    fp,
    fn: positive.length - tp,
    tn: negative.length - fp
  })
  expect(positive).toHaveLength(50)
  expect(negative).toHaveLength(50)
  expect(tp / (tp + fp)).toBeGreaterThanOrEqual(0.95)
  expect(tp / positive.length).toBeGreaterThanOrEqual(0.7)
  expect(storyMembership([positive[0][0], { ...positive[0][1], kind: 'resource' }])).toEqual([])
})

test('filter before grouping across the page boundary, promote the eligible representative', () => {
  const keys: FeedKey[] = Array.from({ length: 50 }, (_, i) => [
    i + 1,
    'https://article.org/' + i,
    'https://site' + i + '.org/',
    [0, 24, 49].includes(i) ? 1 : null,
    'original',
    'Article ' + i,
    undefined,
    now + 1000
  ])
  const all = storyGroups(keys)
  expect(all).toHaveLength(48)
  expect(all[0].map((k) => k[0])).toEqual([1, 25, 50])
  const hidden = { ...initial, muted: [keys[0][2]!], hidden: [keys[49][1]] }
  const filtered = storyGroups(visibleKeys(keys, undefined, hidden, now))
  expect(filtered.flat().some((k) => k[0] === 1 || k[0] === 50)).toBe(false)
  expect(filtered.filter((group) => group[0][3] === 1)[0][0][0]).toBe(25)
  expect(storyGroups(visibleKeys(keys, new Set([keys[24][1]]), hidden, now)).flat()).toHaveLength(
    47
  )
  expect(visibleKeys(keys, undefined, initial, now + 1000)).toHaveLength(0)
})

test('calendar matches raw daily drill-down across credited sources, midnight, cap, refresh failures and removal', () => {
  const from = (n: number, date: number) =>
    post(n, 'Identity ' + n, {
      published: new Date(date).toISOString(),
      expiresAt: date + 30 * day
    })
  const midnight = Date.parse('2026-12-29')
  const rows = [
    ...Array.from({ length: 20 }, (_, i) => from(100 + i, midnight + i * 1000)),
    { ...from(200, midnight), url: 'https://second-feed.example/article' },
    { ...from(201, midnight - 1), url: 'https://second-feed.example/yesterday' },
    { ...from(202, midnight), kind: 'resource' as const },
    { ...from(203, midnight - 30 * day + 11 * 60000) },
    { ...from(204, midnight), expiresAt: now },
    {
      ...from(205, midnight),
      source: { ...source, url: 'https://another.org/' },
      publisherUrl: 'https://second-feed.example/article'
    },
    { ...from(206, midnight), published: null }
  ]
  withFeed(rows, (db) => {
    db.run("INSERT INTO feeds(url,posts,due,checked,failures) VALUES('feed','[]',?,?,2)", [
      now,
      now
    ])
    db.run("INSERT INTO sources(url,feed,discovery) VALUES(?,'feed',0)", [source.url])
    db.run("UPDATE feeds SET posts=? WHERE url='feed'", [JSON.stringify(rows.slice(0, 20))])
    const c = calendarData(db, source.url, calendarDay(now), 'v0', now)
    expect(c.coverage.some((note) => note.includes('reached its 20-post cap'))).toBe(true)
    expect(c.changed).toBe(true)
    expect(c.outage).toBe(true)
    expect(c.checked).toBe(now)
    expect(c.days).toHaveLength(30)
    expect(c.days.at(-1)?.count).toBe(21)
    expect(c.rows).toHaveLength(21)
    expect(c.days.at(-2)?.count).toBe(1)
    expect(c.days.reduce((count, d) => count + d.count, 0)).toBe(22)
    expect(calendarData(db, 'https://another.org/', calendarDay(now), 'v1', now).rows).toHaveLength(
      1
    )
    expect(calendarData(db, 'https://missing.org/', undefined, undefined, now).missing).toBe(true)
    for (const d of c.days)
      expect(calendarData(db, source.url, d.day, 'v1', now).rows.length).toBe(d.count)
    expect(db.query('SELECT count(*) FROM rss_story_members').values()).toEqual([[2]])
    expect(findArticles(db, parseQuery(''), 0, 72, 'v1', now).total).toBe(24)
    db.run('DELETE FROM positions')
    removeUnpublishedArticles(db)
    expect(calendarData(db, source.url, calendarDay(now), 'v1', now).rows).toHaveLength(0)
    for (const table of [
      'rss_story_members',
      'discovery_dates',
      'discovery_facets',
      'discovery_terms'
    ])
      expect(db.query('SELECT count(*) FROM ' + table).values()).toEqual([[0]])
    expect(findArticles(db, parseQuery('identity'), 0, 72, 'v1', now).total).toBe(0)
  })
})
