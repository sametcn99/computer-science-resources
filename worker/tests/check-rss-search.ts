import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { deadline, lifetime, webOrigin } from '../../shared/rss/links'
import { rssSample, rssPerformance } from '../../scripts/rss-console'
import type { Post } from '../../shared/rss/posts'

const root = mkdtempSync(tmpdir() + '/csbuddy-search-')
process.env.CSBUDDY_STORAGE = root
const { assess, refreshSearchPages } = await import('../rss/search-pages')
const { indexNowKey, searchGuide } = await import('../../shared/rss/search-pages')
const { changes, notify } = await import('../rss/indexnow')
const { fixture } = await import('./rss-fixture')
const { GET } = await import('../../web/app/rss/sitemap.xml/route')
const { GET: proof } = await import('../../web/app/indexnow.txt/route')
const { publish } = await import('../rss/store')
const now = Date.now()
const db = await fixture(root, now)
const sitemap = (query = '') => GET(new Request(webOrigin + '/rss/sitemap.xml' + query))
try {
  const [{ id }] = changes(db, now)
  const expires = deadline(id)
  const row = db
    .query<{ payload: string }, [string]>(
      "SELECT payload FROM rss_events WHERE json_extract(payload,'$.articleId')=?"
    )
    .get(id)!
  const post: Post = JSON.parse(row.payload)
  expect(expires).toBe(Date.parse(post.published!) + lifetime)
  expect(searchGuide(db, id, expires - 1)?.resources.length).toBeGreaterThanOrEqual(2)
  expect(searchGuide(db, id, expires)).toBeUndefined()
  expect(assess(post, db.matchStudy, expires).reason).toBe('invalid')
  // Neither the app nor the sitemap waits for the next deletion sweep.
  const clock = Date.now
  try {
    Date.now = () => expires
    expect(await sitemap().text()).not.toContain('<url>')
    expect(db.query('SELECT 1 FROM rss_search WHERE id=?').get(id)).toBeTruthy()
  } finally {
    Date.now = clock
  }
  db.run('PRAGMA user_version=11')
  expect(sitemap().status).toBe(503)
  expect(searchGuide(db, id)).toBeUndefined()
  db.run('PRAGMA user_version=12')
  for (const values of [
    { webOnly: true },
    { summary: '' },
    { summary: 'Brief' },
    { kind: 'resource' as const },
    { summary: 'repeated '.repeat(32) },
    { url: post.url + '?token=signed' },
    { published: new Date(now + 60000).toISOString() },
    { expiresAt: expires + 1 },
    {
      title: 'Unknown bulletin',
      summary:
        'A long sentence about gardening and nature for people with large outdoor spaces and access to their own plots and fields.'
    }
  ]) {
    expect(assess({ ...post, ...values }, db.matchStudy, now).reason).not.toBe('eligible')
  }
  expect((await sitemap().text()).match(/<url>/g)).toHaveLength(1)
  expect(sitemap('?page=0').status).toBe(404)
  expect(sitemap('?page=2').status).toBe(404)
  const sample = await rssSample(webOrigin, () => sitemap().text(), now)
  expect(sample).toEqual([{ group: 'rss', path: '/rss/post/' + id }])
  const testKey = 'fixture-public-ownership'
  delete process.env.RSS_INDEXNOW_KEY
  expect(proof().status).toBe(404)
  process.env.RSS_INDEXNOW_KEY = testKey
  expect(await proof().text()).toBe(testKey)
  delete process.env.RSS_INDEXNOW_KEY
  expect(indexNowKey('')).toBeUndefined()
  expect(indexNowKey(testKey)).toBe(testKey)
  const requests: string[][] = []
  const mock = async (url: string, options: RequestInit) => {
    if (url === webOrigin + '/indexnow.txt') return new Response(testKey)
    expect(url).toBe('https://api.indexnow.org/indexnow')
    const body = JSON.parse(String(options.body))
    expect(body.keyLocation).toBe(webOrigin + '/indexnow.txt')
    expect(body.host).toBe(new URL(webOrigin).hostname)
    requests.push(body.urlList)
    return new Response(null, { status: 202 })
  }
  await expect(notify(db, testKey, async () => new Response('wrong'), now)).rejects.toThrow()
  await expect(
    notify(
      db,
      testKey,
      async (url, options) =>
        options.method === 'POST' ? new Response(null, { status: 429 }) : mock(url, options),
      now
    )
  ).rejects.toThrow()
  expect(await notify(db, testKey, mock, now)).toBe(1)
  expect(await notify(db, testKey, mock, now)).toBe(0)
  expect(changes(db, expires)).toEqual([{ id, digest: null }])
  const update = db.query('UPDATE rss_events SET payload=? WHERE url=?')
  update.run(JSON.stringify({ ...post, title: post.title + ' revised' }), post.url)
  expect(searchGuide(db, id, now)).toBeUndefined()
  refreshSearchPages(db, db.matchStudy, now)
  expect(await notify(db, testKey, mock, now)).toBe(1)
  const insert = db.query('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)')
  db.run('SAVEPOINT duplicates')
  for (const [i, extra] of [
    { title: post.title + ' revised', url: post.url + '/other' },
    { title: post.title + ' different', url: post.url + '?utm_source=example' }
  ].entries()) {
    const articleId = expires.toString(36) + '-' + String(i).repeat(32)
    insert.run(extra.url, JSON.stringify({ ...post, ...extra, articleId }), now)
  }
  refreshSearchPages(db, db.matchStudy, now)
  expect(changes(db, now)).toHaveLength(0)
  expect(db.query('SELECT count(*) FROM rss_search_visible').values()).toEqual([[1]])
  db.run('DELETE FROM rss_events WHERE url=?', [post.url])
  expect(searchGuide(db, id, now)).toBeUndefined()
  expect(changes(db, now)).toContainEqual({ id, digest: null })
  db.run('ROLLBACK TO duplicates; RELEASE duplicates')
  db.run('BEGIN')
  db.run(`WITH RECURSIVE ids(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM ids WHERE i<10000)
    INSERT INTO rss_events(url,payload,discovered) SELECT 'https://example.invalid/'||i,'{}',0 FROM ids`)
  db.run(
    `INSERT INTO rss_search SELECT sequence,?||printf('%032x',sequence),?,'eligible',url,url,'{}','digest'
    FROM rss_events WHERE discovered=0`,
    [expires.toString(36) + '-', expires]
  )
  db.run('COMMIT')
  expect(await sitemap().text()).toContain('<sitemapindex')
  expect((await sitemap('?page=1').text()).match(/<url>/g)).toHaveLength(10000)
  expect((await sitemap('?page=2').text()).match(/<url>/g)).toHaveLength(1)
  expect(changes(db, now)).toHaveLength(500)
  const parts = await rssSample(webOrigin, (url) => sitemap(new URL(url).search).text(), now)
  expect(parts).toHaveLength(10)
  expect(new Set(parts.map((item) => item.path)).size).toBe(10)
  db.run('DELETE FROM rss_events WHERE discovered=0')
  db.run("INSERT INTO crawler_links VALUES('example.org')")
  publish(db, now)
  expect(searchGuide(db, id, now)).toBeUndefined()
  expect(await sitemap().text()).not.toContain('<url>')
  expect(await notify(db, testKey, mock, now)).toBe(1)
  expect(requests).toEqual(Array(3).fill([webOrigin + '/rss/post/' + id]))
  expect(changes(db, now)).toHaveLength(0)
  publish(db, now + lifetime)
  expect(db.query('SELECT * FROM rss_search').get()).toBeNull()
  const metrics = await rssPerformance(
    async (body) => {
      const { dimensions, dimensionFilterGroups } = body as {
        dimensions: string[]
        dimensionFilterGroups: { filters: { expression: string }[] }[]
      }
      const pattern = new RegExp(dimensionFilterGroups[0].filters[0].expression)
      expect(pattern.test('https://csbuddy.dev/rss/post/' + id)).toBeTrue()
      expect(pattern.test('https://csbuddy.dev/rss')).toBeFalse()
      return {
        rows:
          dimensions[0] === 'date'
            ? [
                { keys: ['2026-12-01'], clicks: 1, impressions: 10, position: 2 },
                { keys: ['2026-12-02'], clicks: 1, impressions: 30, position: 6 }
              ]
            : []
      }
    },
    '2026-12-01',
    '2026-12-02'
  )
  expect(metrics.ctr).toBe(0.05)
  expect(metrics.position).toBe(5)
  console.log(
    'Verified eligibility, duplicates, rights, expiry, sitemap splitting, IndexNow lifecycle and RSS Search Console aggregates offline.'
  )
} finally {
  db.close()
  rmSync(root, { recursive: true, force: true })
}
