import { expect } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ResourceArticles } from '../web/app/resource-articles'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Database } from 'bun:sqlite'
import { deadline, lifetime, referralUrl, webOrigin } from '../shared/rss/links'
import { message } from '../telegram/message'
import { store } from '../telegram/store'

const root = mkdtempSync(tmpdir() + '/csbuddy-links-')
process.env.CSBUDDY_STORAGE = root
process.env.CSBUDDY_OUTBOUND_DB = root + '/outbound.sqlite'
const { openStore, publish } = await import('../worker/rss/store')
const { relatedPosts, publisherPosts, learningResources } = await import('../web/app/rss/article')
const { resourceFeeds, subscriptionFeed } = await import('../web/app/rss/resource-feeds')
const { resourcePosts, resourcePublishers } = await import('../web/app/rss/resource-posts')
const { buildFeed } = await import('../worker/rss/search-index')
const { identify } = await import('../worker/rss/permalinks')
const { current } = await import('../shared/rss/publication')
const { GET } = await import('../web/app/go/[id]/route')
const { POST } = await import('../web/app/api/rss/events/route')
const { searchFeed } = await import('../web/app/rss/query')
const { purge, ranking, articleActivity, count, counters } = await import('../web/app/rss/metrics')
const now = Date.now()
let clock = now
const queue = store(':memory:', 'test', () => clock)
const url = 'https://example.org/'
const sources = [
  { url, feedUrl: url + 'feed', name: 'Publisher', topic: 'Databases', subtopic: 'Query Engines' }
]
let db = openStore(root, sources, now)
try {
  // A discovered feed must have succeeded, even when it has no current posts.
  expect(resourceFeeds(db).has(url)).toBe(false)
  expect(subscriptionFeed(url, db)).toBeUndefined()
  db.run('UPDATE feeds SET success=?,checked=?', [now, now])
  expect(subscriptionFeed(url, db)).toBe(url + 'feed')
  expect(resourceFeeds(db).get(url)?.feed).toBe(url + 'feed')
  expect(resourceFeeds(db, 'followable').get(url)?.feed).toBeUndefined()
  db.run('SAVEPOINT subscriptions')
  db.run('UPDATE feeds SET failures=1,checked=?', [now + 1])
  expect(resourceFeeds(db).has(url)).toBe(true)
  expect(resourceFeeds(db).get(url)?.feed).toBeUndefined()
  expect(subscriptionFeed(url, db)).toBeUndefined()
  const publicFeed = 'https://rss.example.org/feed?format=rss&author=12'
  for (const endpoint of [
    publicFeed,
    'invalid',
    'http://example.org/feed',
    'https://localhost/feed',
    'https://127.0.0.1/feed',
    'https://example.org:444/feed',
    'https://user:pass@example.org/rss',
    'https://example.org/feed?access_token=sample',
    'https://example.org/feed?api%5Fkey=sample',
    'https://example.org/feed?X-Amz-Signature=sample',
    'https://example.org/feed?id=0123456789abcdef0123456789abcdef',
    'https://example.org/private/feed',
    'https://example.org/rss/%74oken/test',
    'https://example.org/rss/0123456789abcdef0123456789abcdef',
    'https://en.wikibooks.org/w/index.php?title=Special%3ARecentChanges&feed=rss',
    'https://iceberg.apache.org/blog/'
  ]) {
    db.run('INSERT INTO feeds(url,posts,due,checked,success) VALUES(?,?,?,?,?)', [
      endpoint,
      '[]',
      now,
      now,
      now
    ])
    db.run('UPDATE sources SET feed=? WHERE url=?', [endpoint, url])
    const expected = endpoint === publicFeed ? endpoint : undefined
    expect(subscriptionFeed(url, db)).toBe(expected)
    const entry = resourceFeeds(db).get(url)
    expect(entry?.feed).toBe(expected)
    expect(entry).not.toHaveProperty('endpoint')
  }
  db.run('UPDATE sources SET feed=? WHERE url=?', [publicFeed, url])
  db.run("UPDATE rss_policy SET config=json_set(config,'$.publishers',json(?))", [
    JSON.stringify([{ hosts: ['rss.example.org'], mode: 'excluded' }])
  ])
  expect(subscriptionFeed(url, db)).toBeUndefined()
  expect(resourceFeeds(db).get(url)?.feed).toBeUndefined()
  db.run('ROLLBACK TO subscriptions; RELEASE subscriptions')
  expect(subscriptionFeed(url, db)).toBe(url + 'feed')
  const quiet = 'https://blog.codinghorror.com/'
  expect(subscriptionFeed(quiet)).toBe(quiet + 'rss/')
  expect(resourceFeeds(db).get(quiet)?.feed).toBe(quiet + 'rss/')
  const index = 'https://iceberg.apache.org/blog/'
  expect(resourceFeeds(db).has(index)).toBe(true)
  expect(subscriptionFeed(index)).toBeUndefined()
  expect(resourceFeeds(db).get(index)?.feed).toBeUndefined()
  db.run('UPDATE feeds SET success=0')
  queue.ingest(db)
  const post = {
    title: 'Indexes',
    url: url + 'article?foo=a%20b&utm_medium=email#heading',
    published: new Date(now - 10000).toISOString(),
    summary: 'Index types'
  }
  db.run('UPDATE feeds SET posts=?', [JSON.stringify([post])])
  publish(db, now)
  const item = current(db).initial[0]
  expect(item.source.subtopic).toBe('Query Engines')
  const key = 'Databases / Query Engines'
  for (const topic of ['Databases', key, 'Other / Query Engines', 'Query Engines']) {
    const params = new URLSearchParams({ topic })
    const expected = topic === key || topic === 'Databases' ? 1 : 0
    expect((await searchFeed(params).json()).total).toBe(expected)
    params.set('mode', 'keys')
    expect((await searchFeed(params).json()).length).toBe(expected)
  }
  const facets = await searchFeed(new URLSearchParams({ mode: 'facets' })).json()
  expect(facets.topics).toEqual([
    { name: 'Databases', count: 1, subtopics: [{ name: 'Query Engines', count: 1 }] }
  ])
  const version = current(db).version
  expect(resourcePublishers(version, db, now)).toEqual([[url]])
  expect(resourcePublishers(version, db, item.expiresAt)).toEqual([])
  const id = item.articleId!
  const catalog = new Database(':memory:')
  catalog.run(
    'CREATE TABLE items(id INTEGER PRIMARY KEY,url TEXT,payload TEXT); CREATE VIRTUAL TABLE terms USING fts5(title,subject)'
  )
  const urls = [
    'https://www.example.co.uk/start',
    ...Array.from({ length: 35 }, (_, i) => 'https://docs.example.co.uk/' + i),
    'https://example.co.uk/course',
    'https://example.org/other',
    'https://a.github.io/',
    'https://b.github.io/',
    'https://example.net/',
    'https://example.com/',
    'https://extra.dev/'
  ]
  for (const [i, url] of urls.entries()) {
    catalog.run('INSERT INTO items VALUES(?,?,?)', [i + 1, url, JSON.stringify({ url })])
    catalog.run("INSERT INTO terms(rowid,title) VALUES(?,'indexes')", [i + 1])
  }
  expect(learningResources(catalog, 'indexes', item).map((row) => row.url)).toEqual([
    urls[0],
    ...urls.slice(-6, -1)
  ])
  catalog.close()
  expect(articleActivity(id)).toEqual({ opens: 0, shares: 0, saves: 0 })
  expect(deadline(id)).toBe(now - 10000 + lifetime)
  queue.ingest(db)
  const pending = queue.next()!
  expect(JSON.parse(pending.payload)).toEqual(item)
  queue.finish(pending.id, 123)
  const body = message(item, { silent: true, previews: false })
  expect(body.entities.find((e) => e.type === 'text_link')?.url).toContain('utm_content=title')
  expect(body.reply_markup.inline_keyboard[0]).toMatchObject([
    { text: 'Read article', url: webOrigin + '/go/' + id + '?via=telegram' },
    { text: 'Details' }
  ])
  const signed = url + 'post?X-Amz-Signature=abc#here'
  expect(referralUrl(signed, 'rss', 'reader')).toBe(signed)
  db.close()
  db = openStore(root, sources, now)
  expect(current(db).initial[0].articleId).toBe(id)
  expect(db.query('SELECT sequence FROM rss_events').values()).toEqual([[1]])
  db.run('UPDATE feeds SET posts=?', [
    JSON.stringify([{ ...post, published: new Date(now).toISOString() }])
  ])
  publish(db, now)
  expect(current(db).initial[0].articleId).toBe(id)
  db.run("UPDATE feeds SET posts='[]'")
  publish(db, now)
  const go = (key: string, init?: RequestInit) =>
    GET(new Request(webOrigin + '/go/' + key + '?via=telegram&url=https://other.test', init), {
      params: Promise.resolve({ id: key })
    })
  expect((await go('missing')).status).toBe(404)
  const openId = crypto.randomUUID()
  const submit = (
    via: string,
    token: string | null = openId,
    extra: Record<string, string> = {},
    origin = webOrigin
  ) =>
    POST(
      new Request(webOrigin + '/api/rss/events?id=' + id + '&via=' + via, {
        method: 'POST',
        headers: {
          origin,
          'x-event-id': crypto.randomUUID(),
          ...(token === null ? {} : { 'x-open-key': token }),
          ...extra
        }
      })
    )
  const event = (via: string, origin = webOrigin) => submit(via, openId, {}, origin)
  expect(event('reader', 'https://other.test').status).toBe(403)
  expect(event('unknown').status).toBe(400)
  expect(event('save', 'https://other.test').status).toBe(403)
  expect(event('share').status).toBe(204)
  expect(event('share').status).toBe(204)
  expect(event('save').status).toBe(204)
  expect(articleActivity(id)).toEqual({ opens: 0, shares: 2, saves: 1 })
  expect(ranking('24h')).toHaveLength(0)
  expect(submit('view', 'invalid').status).toBe(400)
  expect(submit('homepage', null).status).toBe(204)
  for (const header of ['dnt', 'sec-gpc'])
    expect(submit('view', openId, { [header]: '1' }).headers.has('x-article-opens')).toBe(false)
  expect(articleActivity(id)?.opens).toBe(0)
  const firstView = submit('view')
  expect(firstView.status).toBe(204)
  expect(firstView.headers.get('x-article-opens')).toBe('1')
  expect(firstView.headers.get('x-open-remaining')).toBe('1800000')
  expect(articleActivity(id)?.opens).toBe(1)
  expect(ranking('24h')).toMatchObject([{ opens: 1, detailViews: 1, shares: 2, saves: 1 }])
  const navigationHeaders = {
    'User-Agent': 'Mozilla/5.0 Chrome/140.0',
    Accept: 'text/html',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-User': '?1'
  }
  for (const headers of [
    {},
    { ...navigationHeaders, 'Sec-Fetch-User': '?0' },
    { ...navigationHeaders, 'User-Agent': 'linkpreview' },
    { ...navigationHeaders, 'Sec-Purpose': 'prefetch' }
  ]) {
    expect((await go(id, { headers })).status).toBe(302)
    expect(articleActivity(id)?.opens).toBe(1)
  }
  const detail = (query = '?via=detail') =>
    GET(new Request(webOrigin + '/go/' + id + query, { headers: navigationHeaders }), {
      params: Promise.resolve({ id })
    })
  const { aggregate, period } = await import('../web/app/metrics/summary')
  const stats = () => aggregate(period(new URLSearchParams(), now)!, now, [counters()])
  for (const query of ['', '?via=unexpected', '?via=detail&via=telegram']) {
    const result = await detail(query)
    expect(result.status).toBe(302)
    expect(result.headers.get('location')).not.toContain('utm_content=article_detail')
    expect(result.headers.has('set-cookie')).toBeFalse()
  }
  expect((await detail()).status).toBe(302)
  expect(stats()).toMatchObject({
    clicks: 1,
    rssClicks: 0,
    publisherRedirects: 4,
    measuredRssClicks: 0
  })
  expect(stats().lists.publisher_redirects).toEqual([
    { label: 'unknown', n: 3 },
    { label: 'detail', n: 1 }
  ])
  expect(articleActivity(id)?.opens).toBe(1)
  expect(submit('publisher', openId, { 'x-event-id': '' }).status).toBe(400)
  expect(submit('publisher', openId, { dnt: '1' }).status).toBe(204)
  expect(submit('publisher', openId, { 'user-agent': 'Googlebot' }).status).toBe(204)
  expect(submit('publisher', openId, {}, 'https://other.test').status).toBe(403)
  const delivery = { 'x-event-id': crypto.randomUUID() }
  for (let n = 0; n < 2; n++) expect(submit('publisher', openId, delivery).status).toBe(204)
  expect(stats()).toMatchObject({ clicks: 2, rssClicks: 1, publisherRedirects: 4 })
  for (let n = 0; n < 10; n++) {
    expect((await detail()).status).toBe(302)
    expect(submit('publisher').headers.get('x-article-opens')).toBe('1')
  }
  expect(stats()).toMatchObject({
    clicks: 12,
    rssClicks: 11,
    measuredRssViews: 1,
    measuredRssClicks: 11,
    publisherRedirects: 14,
    websiteOpens: { credited: 1, repeat: 11 }
  })
  for (const via of ['reader', 'view', 'most_read', 'homepage'])
    expect(submit(via).headers.get('x-article-opens')).toBe('1')
  const retry = crypto.randomUUID()
  expect(submit('view', openId, { 'x-event-id': retry }).status).toBe(204)
  expect(
    submit('view', crypto.randomUUID(), { 'x-event-id': retry }).headers.get('x-article-opens')
  ).toBe('1')
  expect(ranking('7d')[0].opens).toBe(1)
  const result = await go(id, { headers: navigationHeaders })
  expect(result.headers.get('set-cookie')).toContain(
    'Path=/go/' + id + '; Max-Age=1800; HttpOnly; Secure; SameSite=Lax'
  )
  const repeated = await go(id, {
    headers: { ...navigationHeaders, cookie: 'other=a; csb_open=1' }
  })
  expect(repeated.status).toBe(302)
  expect(repeated.headers.has('set-cookie')).toBe(false)
  expect(articleActivity(id)?.opens).toBe(2)
  expect(stats().socialOpens).toEqual({ credited: 1, repeat: 1 })
  expect(stats().lists.publisher_redirects).toContainEqual({ label: 'telegram', n: 2 })
  expect(stats().rssClicks).toBe(11)
  const privateGo = await go(id, { headers: { ...navigationHeaders, 'sec-gpc': '1' } })
  expect(privateGo.headers.has('set-cookie')).toBe(false)
  expect(privateGo.status).toBe(302)
  expect(result.status).toBe(302)
  expect(result.headers.get('location')).toContain('foo=a%20b&utm_medium=email&utm_source=')
  expect(result.headers.get('location')).toEndWith(
    'utm_campaign=telegram&utm_content=read_article#heading'
  )
  const discord = await GET(
    new Request(webOrigin + '/go/' + id + '?via=discord', {
      headers: { 'User-Agent': 'Discordbot' }
    }),
    { params: Promise.resolve({ id }) }
  )
  expect(discord.headers.get('location')).toContain('utm_campaign=discord&utm_content=read_article')
  await go(id, { method: 'HEAD' })
  await go(id, { headers: { 'User-Agent': 'TelegramBot' } })
  await go(id, { headers: { 'Sec-Purpose': 'prefetch' } })
  expect(submit('reader', crypto.randomUUID()).status).toBe(204)
  expect(articleActivity(id)).toEqual({ opens: 3, shares: 2, saves: 1 })
  expect(articleActivity(id, item.expiresAt)).toEqual({ opens: 0, shares: 0, saves: 0 })
  expect(articleActivity(id, now + 8 * 86400000)?.opens).toBe(3)
  const page = await searchFeed(new URLSearchParams('window=7d&q=indexes&topic=Databases')).json()
  const childPage = await searchFeed(new URLSearchParams({ window: '7d', topic: key })).json()
  expect(childPage.rows).toEqual(page.rows)
  expect(page.rows[0]).toMatchObject({
    opens: 3,
    outboundOpens: 2,
    detailViews: 1,
    shares: 2,
    saves: 1
  })
  expect(searchFeed(new URLSearchParams('window=30d')).status).toBe(400)
  expect(ranking('24h', now + 25 * 3600000)).toHaveLength(0)
  expect(ranking('7d', now + 25 * 3600000)).toHaveLength(1)
  // Crossing a bucket boundary must not reset or extend a window.
  const start = Math.ceil(now / 3600000) * 3600000 - 1000
  const token = crypto.randomUUID()
  const at = (offset: number, articleId = id) => {
    const response = new Headers()
    const request = new Request(webOrigin, { method: 'POST', headers: { 'x-open-key': token } })
    expect(
      count(
        request,
        { ...item, articleId },
        'publisher',
        crypto.randomUUID(),
        response,
        start + offset
      )
    ).toBe(204)
    return response.get('x-article-opens')
  }
  expect(at(0)).toBe('4')
  expect(at(2000)).toBe('4')
  expect(at(2000, 'another')).toBe('1')
  expect(at(1799999)).toBe('4')
  expect(at(1800000)).toBe('5')
  process.env.CSBUDDY_OPEN_COOLDOWN = '0'
  try {
    expect((await detail()).status).toBe(302)
    expect(articleActivity(id)?.opens).toBe(5)
    expect(submit('publisher').headers.get('x-article-opens')).toBe('6')
  } finally {
    delete process.env.CSBUDDY_OPEN_COOLDOWN
  }
  counters().run("DELETE FROM counts WHERE article='another'")
  purge(start + 3600000)
  expect(counters().query('SELECT count(*) FROM recent_opens').values()).toEqual([[0]])
  // Include a stale generation and a topic-only match to exercise both selection paths.
  const candidates = [
    'Query plans',
    'Indexes in SQLite',
    'Indexes in Rust',
    'Indexing basics',
    'Fast indexes',
    'Indexes in SQLite',
    'Expired indexes',
    'Older indexes'
  ].map((title, i) => ({
    ...item,
    title,
    summary: '',
    url: url + i,
    source: {
      ...item.source,
      url: [1, 2].includes(i)
        ? 'https://sqlite.org/'
        : i === 4
          ? url
          : 'https://publisher' + i + '.test/',
      topic: i === 3 ? 'Networking' : 'Databases'
    }
  }))
  identify(db, candidates, now)
  candidates[6].expiresAt = now
  db.run("INSERT INTO publications(slot,version) VALUES(100,'older'),(101,'latest')")
  buildFeed(db, [candidates[7]], 100)
  buildFeed(db, candidates.slice(0, 7), 101)
  db.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)', [
    candidates[4].url,
    JSON.stringify(candidates[4]),
    now
  ])
  // Only the current generation is visible, including an exact shared feed alias.
  const alias = url + 'shared'
  db.run('INSERT INTO sources(url,feed,discovery) SELECT ?,feed,0 FROM sources WHERE url=?', [
    alias,
    url
  ])
  db.run("UPDATE publications SET facets=? WHERE version='latest'", [
    JSON.stringify(
      [item, candidates[6], candidates[7]].map(({ source }) => [source.url, source.name])
    )
  ])
  expect(resourcePublishers('latest', db, now)).toEqual([[url, alias]])
  const selected = resourcePosts(
    alias,
    [item.source, candidates[1].source, candidates[6].source, candidates[7].source],
    db,
    now
  )
  expect(selected.own.map((p) => p.title)).toEqual(['Fast indexes'])
  expect(selected.similar.map((p) => p.title)).toEqual(['Indexes in SQLite', 'Indexes in Rust'])
  const notice = 'Some posts may cover the publisher’s own products.'
  const render = (productRelatedFeed?: boolean, own = selected.own) =>
    renderToStaticMarkup(
      createElement(ResourceArticles, {
        name: 'Publisher',
        own,
        similar: selected.similar,
        productRelatedFeed
      })
    )
  const [publisherSection, similarSection] = render(true).split('aria-labelledby="similar-posts"')
  expect(publisherSection).toContain(notice)
  expect(similarSection).not.toContain(notice)
  expect(render(true, [])).not.toContain(notice)
  expect(render(false)).not.toContain(notice)
  expect(render()).not.toContain(notice)
  expect(resourcePosts(url + 'other', [], db, now)).toEqual({ own: [], similar: [] })
  expect(resourcePosts(url + 'other', [item.source], db, now).similar[0].title).toBe('Fast indexes')
  expect(resourcePosts(url, [], db, item.expiresAt).own).toEqual([])
  expect(publisherPosts(item).map((p) => p.title)).toEqual(['Fast indexes'])
  expect(relatedPosts(item, db, now).map((p) => p.title)).toEqual([
    'Indexes in SQLite',
    'Query plans'
  ])
  db.run('DELETE FROM publications WHERE slot IN (100,101)')
  db.run('DELETE FROM positions WHERE slot IN (100,101)')
  clock = item.expiresAt!
  publish(db, clock)
  queue.purge()
  purge(clock)
  expect(db.query('SELECT count(*) FROM rss_events').values()).toEqual([[0]])
  expect(queue.db.query('SELECT count(*) FROM queue').values()).toEqual([[0]])
  const counts = new Database(process.env.CSBUDDY_OUTBOUND_DB, { readonly: true })
  expect(counts.query('SELECT count(*) FROM recent_opens').values()).toEqual([[0]])
  expect(counts.query('SELECT count(*) FROM counts').values()).toEqual([[0]])
  counts.close()
  expect((await go((now - 1).toString(36) + id.slice(id.indexOf('-')))).status).toBe(410)
  console.log('Verified RSS links, Telegram formatting, anonymous rankings and expiry.')
} finally {
  queue.db.close()
  db.close()
  rmSync(root, { recursive: true, force: true })
}
