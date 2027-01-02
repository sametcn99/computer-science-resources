import { readFilters, query, dateIssue, lastWeek } from '../web/app/analytics/format'
import { expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { clean, initialize, write, day, hour, excluded } from '../web/app/metrics/store'
import { aggregate, period, iso } from '../web/app/metrics/summary'
import { parse, byPath } from '../web/app/metrics/input'
import { actions } from '../web/app/metrics/schema'
import { toolUsage } from '../web/app/metrics/tools'

test('Start action receipts allow fixed events only, without subject or input fields', () => {
  const headers = new Headers()
  const events = actions.filter((name) => name.startsWith('start_'))
  expect(events).toHaveLength(10)
  for (const event of events) {
    const payload = { v: '1', eventId: crypto.randomUUID(), event }
    expect(parse(payload, headers)?.points).toEqual([['events', event]])
    for (const field of ['topic', 'query', 'publisher', 'url', 'text', 'path', 'device', 'history'])
      expect(parse({ ...payload, [field]: 'local' }, headers)).toBeUndefined()
  }
  expect(
    parse({ v: '1', eventId: crypto.randomUUID(), event: 'start_unknown' }, headers)
  ).toBeUndefined()
})

const now = Date.now()
const dates = period(new URLSearchParams(), now)!
test('tool use accepts only registered IDs and never publishes per-tool counts', () => {
  const db = initialize(new Database(':memory:'))
  const headers = new Headers({ 'cf-ipcountry': 'TR', 'user-agent': 'Desktop' })
  const payload = { v: '1', eventId: crypto.randomUUID(), event: 'tool_used', tool: 'json' }
  for (const tool of [undefined, 'missing-tool', '/tools/json', 'json?input=private', 'JSON'])
    expect(parse({ ...payload, tool }, headers)).toBeUndefined()
  for (const field of [
    'input',
    'output',
    'query',
    'file',
    'error',
    'mode',
    'url',
    'path',
    'source'
  ])
    expect(parse({ ...payload, [field]: 'private' }, headers)).toBeUndefined()
  expect(parse({ ...payload, event: 'start_tool_opened' }, headers)).toBeUndefined()
  const event = parse(payload, headers)!
  expect(event.points).toEqual([['tool_used', 'json']])
  for (let i = 0; i < 2; i++) write(db, event.id, event.points, undefined, now)
  expect(toolUsage(db, 7, now)).toEqual([{ id: 'json', uses: 1 }])
  const end = Math.floor(now / hour) + 1
  for (const [age, tool, n] of [
    [1, 'mermaid', 6],
    [1, 'retired-tool', 200],
    [0, 'json', 50],
    [7 * 24, 'json', 5],
    [7 * 24 + 1, 'jq', 10],
    [30 * 24 + 1, 'qr', 15],
    [90 * 24 + 1, 'uuid', 32]
  ] as const)
    db.run("INSERT INTO metric_hourly VALUES(?,'tool_used',?,?)", [end - age, tool, n])
  expect(toolUsage(db, 7, now)).toEqual([
    { id: 'json', uses: 6 },
    { id: 'mermaid', uses: 6 }
  ])
  expect(toolUsage(db, 30, now)[0]).toEqual({ id: 'jq', uses: 10 })
  expect(toolUsage(db, 90, now)[0]).toEqual({ id: 'qr', uses: 15 })
  const report = aggregate(dates, now, [db])
  expect(report.lists).toEqual({})
  expect(report.views).toBe(0)
  expect(report.delivery).toMatchObject({ accepted: 1, duplicate: 1 })
  clean(db, now + 91 * day)
  expect(toolUsage(db, 90, now)).toEqual([])
  db.close()
})

test('one receipt per delivery, rollback on failure, isolated RSS detail counts', () => {
  const db = initialize(new Database(':memory:'))
  const rss = initialize(new Database(':memory:'))
  const id = crypto.randomUUID()
  expect(() =>
    write(db, id, [['views', '/']], () => {
      throw Error('unavailable')
    })
  ).toThrow()
  for (let i = 0; i < 3; i++) expect(write(db, id, [['views', '/rss']])).toBe(204)
  const detail = crypto.randomUUID()
  for (let i = 0; i < 3; i++) write(rss, detail, [['views', 'RSS articles']])
  write(rss, crypto.randomUUID(), [['clicks', 'RSS publisher']])
  const report = aggregate(dates, now, [db, rss])
  expect(report.views).toBe(2)
  expect(report.live).toBe(2)
  expect(report.clicks).toBe(1)
  expect(report.daily.reduce((sum, row) => sum + row.views, 0)).toBe(2)
  for (let i = 0; i < 3; i++) write(db, crypto.randomUUID(), [['views', '/profile']])
  expect(aggregate(dates, now, [db, rss]).views).toBe(5)
  expect(write(db, 'bad', [])).toBe(400)
  db.close()
  rss.close()
})
test('a mixed deployment hour separates old redirects, new GETs and browser clicks without rewriting history', () => {
  const db = initialize(new Database(':memory:'))
  const range = period(new URLSearchParams({ from: iso(now) }), now)!
  const bucket = Math.floor(now / hour)
  const start = aggregate(range, now, [db]).publisherSince
  for (const [label, n] of [
    ['RSS detail', 3774],
    ['RSS telegram', 5],
    ['RSS discord', 6],
    ['RSS reader', 2],
    ['Catalog', 3]
  ] as const)
    db.run("INSERT INTO metric_hourly VALUES(?,'clicks',?,?)", [bucket, label, n])
  write(
    db,
    undefined,
    [
      ['coverage', 'articleViews'],
      ['coverage', 'detailClicks'],
      ['publisher_redirects', 'unknown']
    ],
    undefined,
    now,
    'counted'
  )
  write(
    db,
    crypto.randomUUID(),
    [
      ['clicks', 'RSS publisher'],
      ['coverage', 'publisherArticleViews']
    ],
    undefined,
    now
  )
  initialize(db)
  const s = aggregate(range, now, [db])
  expect(s.publisherSince).toBe(start)
  expect(s).toMatchObject({
    clicks: 6,
    rssClicks: 1,
    measuredRssViews: 1,
    measuredRssClicks: 1,
    publisherRedirects: 3786,
    legacyRedirects: 3785
  })
  expect(s.hourly.at(-1)).toMatchObject({ clicks: 6, redirects: 3786 })
  expect(s.daily[0]).toMatchObject({ clicks: 6, redirects: 3786 })
  expect(s.lists.clicks.map((r) => r.label)).toEqual(['Catalog', 'RSS reader', 'RSS publisher'])
  expect(s.lists.publisher_redirects.map((r) => r.label)).toEqual([
    'legacy',
    'discord',
    'telegram',
    'unknown'
  ])
  expect(db.query("SELECT n FROM metric_hourly WHERE label='RSS detail'").values()).toEqual([
    [3774]
  ])
  db.close()
})
test('bounded history, automatic expiry, low volume suppression and no personal fields', () => {
  const db = initialize(new Database(':memory:'))
  const payload = { v: '1', eventId: crypto.randomUUID(), event: 'page_view', path: '/profile' }
  const h = new Headers({
    'user-agent': 'secret-agent',
    'cf-ipcountry': 'TR',
    cookie: 'private-cookie'
  })
  for (const bad of [
    { path: '/profile#secret' },
    { query: 'secret' },
    { event: 'unknown' },
    { path: '/rss/post/id' },
    { visitor: 'secret' }
  ])
    expect(parse({ ...payload, ...bad }, h)).toBeUndefined()
  const event = parse(payload, h)!
  expect(JSON.stringify(event)).not.toContain('secret')
  write(db, event.id, event.points)
  expect(aggregate(dates, now, [db]).lists.countries).toEqual([])
  for (let i = 0; i < 4; i++) write(db, crypto.randomUUID(), event.points)
  expect(aggregate(dates, now, [db]).lists.countries[0].n).toBe(5)
  const before = (n: number) => period(new URLSearchParams({ from: iso(now - n * day) }), now)
  expect(before(89)).toBeDefined()
  expect(before(90)).toBeUndefined()
  expect(period(new URLSearchParams('from=bad'), now)).toBeUndefined()
  clean(db, now + day + hour)
  expect(db.query('SELECT * FROM metric_seen').all()).toHaveLength(0)
  expect(db.query('SELECT * FROM metric_hourly').all().length).toBeGreaterThan(0)
  clean(db, now + 90 * day + hour)
  for (const name of ['hourly', 'live', 'health', 'seen'])
    expect(db.query('SELECT * FROM metric_' + name).all()).toHaveLength(0)
  db.close()
})
test('catalog validation and bot, prefetch and opt-out exclusions', () => {
  const path = byPath.keys().next().value
  expect(
    parse(
      { v: '1', event: 'source_visit', eventId: crypto.randomUUID(), path, placement: 'detail' },
      new Headers()
    )?.points
  ).toContainEqual(['clicks', 'Catalog'])
  for (const [k, v] of [
    ['dnt', '1'],
    ['sec-gpc', '1'],
    ['purpose', 'prefetch'],
    ['user-agent', 'Googlebot'],
    ['rsc', '1']
  ])
    expect(excluded(new Request('https://csbuddy.dev/', { headers: { [k]: v } }))).toBe(true)
})

import { anomalies, sample } from '../web/app/metrics/quality'
test('coverage alarms and single-day charts', () => {
  const db = initialize(new Database(':memory:'))
  write(db, crypto.randomUUID(), [
    ['views', '/'],
    ['coverage', 'documents']
  ])
  const current = sample([db], Math.floor(now / hour) + 1, 1)
  expect(current.documents).toBe(1)
  expect(anomalies({ ...current, documents: 0, html: 40 }, current)).toContain(
    'document events stopped'
  )
  expect(anomalies({ ...current, failed: 1 }, current)).toContain('write failures')
  const today = period(new URLSearchParams({ from: iso(now) }), now)!
  expect(aggregate(today, now, [db]).hourly.at(-1)?.views).toBe(1)
  db.close()
})

test('comparison requires two full periods and separates article click density', () => {
  const db = initialize(new Database(':memory:'))
  const today = Math.floor(now / day) * day
  const yesterday = period(
    new URLSearchParams({ from: iso(today - day), to: iso(today - day) }),
    now
  )!
  db.run('UPDATE metric_start SET since=?', [today - 3 * day])
  write(db, crypto.randomUUID(), [['views', '/profile']], undefined, today - 2 * day)
  write(db, crypto.randomUUID(), [['views', 'RSS articles']], undefined, today - day)
  write(db, crypto.randomUUID(), [['clicks', 'RSS publisher']], undefined, today - day)
  const data = aggregate(yesterday, now, [db])
  expect(data.previous?.views).toBe(1)
  expect(data.rssViews).toBe(1)
  expect(data.rssClicks).toBe(1)
  expect(aggregate(dates, now, [db]).previous).toBeNull()
  db.close()
})

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
test('a blocked writer or read-only disk never acknowledges an increment, retries survive restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'csbuddy-analytics-'))
  const file = join(dir, 'test.sqlite')
  const id = crypto.randomUUID()
  const push = (d: Database) => write(d, id, [['views', '/rss']])
  try {
    const db = initialize(new Database(file, { create: true }))
    const lock = new Database(file)
    lock.run('BEGIN IMMEDIATE')
    try {
      expect(() => push(db)).toThrow()
    } finally {
      lock.run('ROLLBACK')
      lock.close()
    }
    expect(push(db)).toBe(204)
    db.close()
    const readOnly = new Database(file, { readonly: true })
    try {
      expect(() => write(readOnly, crypto.randomUUID(), [['views', '/rss']])).toThrow()
    } finally {
      readOnly.close()
    }
    const reopened = initialize(new Database(file))
    expect(push(reopened)).toBe(204)
    expect(aggregate(dates, now, [reopened]).views).toBe(1)
    reopened.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

import { navigation, redirectKind } from '../web/app/metrics/traffic'
test('navigation and RSS redirects require browser evidence, never a user identifier', () => {
  const headers = {
    'user-agent': 'Mozilla/5.0 Chrome/140.0',
    accept: 'text/html,application/xhtml+xml',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-dest': 'document'
  }
  const req = (extra: Record<string, string> = {}, method = 'GET') =>
    new Request('https://csbuddy.dev/rss', { method, headers: { ...headers, ...extra } })
  expect(navigation(req())).toBeTrue()
  expect(redirectKind(req())).toBe('unverified')
  expect(redirectKind(req({ 'sec-fetch-user': '?1' }))).toBe('counted')
  for (const [key, val] of [
    ['accept', 'text/html;q=0'],
    ['user-agent', 'curl/8'],
    ['user-agent', 'TelegramBot'],
    ['sec-fetch-dest', 'iframe'],
    ['sec-fetch-mode', 'cors'],
    ['dnt', '1'],
    ['sec-gpc', '1'],
    ['rsc', '1'],
    ['sec-purpose', 'prefetch;prerender'],
    ['x-moz', 'prefetch'],
    ['next-router-prefetch', '1']
  ]) {
    const request = req({ [key]: val, 'sec-fetch-user': '?1' })
    expect(navigation(request)).toBeFalse()
    expect(redirectKind(request)).not.toBe('counted')
  }
  expect(navigation(req({}, 'POST'))).toBeFalse()
  expect(redirectKind(req({}, 'HEAD'))).toBe('automatic')
})
test('coverage uses matched counters, excludes SPA loads and keeps old redirects out of new rates', () => {
  const db = initialize(new Database(':memory:'))
  const rss = initialize(new Database(':memory:'))
  const bucket = Math.floor(now / hour)
  db.run("INSERT INTO metric_hourly VALUES(?,'requests','HTML requests',301)", [bucket])
  db.run("INSERT INTO metric_health VALUES(?,'accepted',88)", [bucket])
  rss.run("INSERT INTO metric_hourly VALUES(?,'clicks','RSS detail',4)", [bucket])
  db.run("INSERT INTO metric_hourly VALUES(?,'coverage','html',2)", [bucket])
  for (const mode of ['spa', 'document']) {
    const payload = parse(
      { eventId: crypto.randomUUID(), v: '1', event: 'page_view', path: '/profile', mode },
      new Headers()
    )!
    write(db, payload.id, payload.points)
    write(db, payload.id, payload.points)
  }
  write(
    rss,
    undefined,
    [
      ['clicks', 'RSS detail'],
      ['coverage', 'detailClicks']
    ],
    undefined,
    now,
    'counted'
  )
  for (const state of [
    'rejected',
    'failed',
    'filtered',
    'limited',
    'unverified',
    'automatic',
    'error'
  ]) {
    db.run('INSERT INTO metric_health VALUES(?,?,1)', [bucket, 'v2.' + state])
  }
  const s = aggregate(period(new URLSearchParams({ from: iso(now) }), now)!, now, [db, rss])
  expect([s.html, s.documents, s.views, s.clicks, s.measuredRssClicks]).toEqual([2, 1, 2, 0, 0])
  expect(s.publisherRedirects).toBe(5)
  expect(s.legacyRedirects).toBe(5)
  expect(s.lists.publisher_redirects).toEqual([{ label: 'legacy', n: 5 }])
  expect(s.daily[0]).toMatchObject({ html: 2, documents: 1 })
  expect(s.hourly.at(-1)).toMatchObject({ html: 2, documents: 1 })
  expect(s.delivery).toEqual({
    accepted: 2,
    duplicate: 2,
    rejected: 1,
    limited: 1,
    filtered: 1,
    failed: 1
  })
  expect(s.redirects).toEqual({ counted: 1, automatic: 1, unverified: 1, error: 1 })
  expect(s.lists.coverage).toBeUndefined()
  expect(sample([db, rss], bucket + 1, 1)).toMatchObject({
    html: 2,
    documents: 1,
    accepted: 2,
    duplicates: 2,
    failed: 2
  })
  db.close()
  rss.close()
})

import { automation, unusualReferrer } from '../web/app/metrics/traffic'
import { originError } from '../web/app/metrics/gate'
import { responseGroup } from '../web/app/metrics/responses'
import { validate } from '../web/app/metrics/input'
import { parseUrl } from '../web/app/browser-url'
import { detailKeys } from '../web/app/metrics/schema'

test('product signatures avoid device substrings and flag referrer anomalies without discarding views', () => {
  const ua = (value: string) => automation(new Headers({ 'user-agent': value }))
  for (const product of [
    'meta-webindexer/1.1',
    'Mozilla/5.0 (compatible; meta-webindexer/1.1; +https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'ReflectionBot/1.0',
    'Googlebot',
    'GPTBot/1.2',
    'facebookexternalhit/1.1',
    'ExampleSpider/2.1'
  ])
    expect(ua(product)).toBe('Crawler')
  for (const product of [
    'Mozilla/5.0 (Linux; Android 12; CUBOT X30 Build/TEST; wv) Chrome/124',
    'Mozilla/5.0 (Android; RobotPhone) Chrome/124',
    'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari/604.1'
  ])
    expect(ua(product)).toBeUndefined()
  for (const agent of [
    'Mozilla/5.0 HeadlessChrome/135.0',
    'linkpreview',
    'LinkPreview/1.0',
    'Link-Preview/1.0'
  ])
    expect(ua(agent)).toBe('Automation')
  const headers = new Headers({
    host: 'csbuddy.dev',
    referer: 'https://csbuddy.dev/resources?private=1',
    'user-agent': 'Chrome/124',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-dest': 'document',
    accept: 'text/html'
  })
  expect(unusualReferrer(headers)).toBeTrue()
  expect(navigation({ headers, method: 'GET' })).toBeTrue()
  for (const ref of ['', 'invalid', 'https://csbuddy.dev/', 'https://example.org/resources']) {
    headers.set('referer', ref)
    expect(unusualReferrer(headers)).toBeFalse()
  }
  expect(parseUrl('')).toBeNull()
  expect(parseUrl('broken')).toBeNull()
  expect(parseUrl('https://example.org/private')?.origin).toBe('https://example.org')
})
test('both collectors enforce origin checks and use bounded reason labels', () => {
  const check = (headers: Record<string, string>) =>
    originError(new Request('https://csbuddy.dev/api/metrics', { method: 'POST', headers }))
  expect(check({})).toBe('missingOrigin')
  expect(check({ origin: 'null' })).toBe('nullOrigin')
  expect(check({ origin: 'https://example.org' })).toBe('originMismatch')
  expect(check({ origin: 'https://csbuddy.dev', 'sec-fetch-site': 'cross-site' })).toBe(
    'fetchMismatch'
  )
  expect(check({ origin: 'https://csbuddy.dev' })).toBeUndefined()
  const input = {
    v: '1',
    eventId: crypto.randomUUID(),
    event: 'page_view',
    path: '/resource/unknown-resource-test'
  }
  expect(validate(input, new Headers())).toBe('unknownResource')
  expect(validate({ ...input, event: 'nope' }, new Headers())).toBe('invalidEvent')
  expect(validate({ ...input, eventId: 'malformed' }, new Headers())).toBe('invalidPayload')
  expect([200, 301, 304, 404, 503].map(responseGroup)).toEqual([
    'successful',
    'redirected',
    'notModified',
    'clientError',
    'serverError'
  ])
})
test('detail counters retain earlier delivery totals, count SPA views separately and expire', () => {
  const db = initialize(new Database(':memory:'))
  const rss = initialize(new Database(':memory:'))
  const bucket = Math.floor(now / hour)
  db.run("INSERT INTO metric_health VALUES(?,'v2.rejected',24)", [bucket])
  for (const key of [...detailKeys, 'unlisted'])
    rss.run('INSERT INTO metric_health VALUES(?,?,1)', [bucket, 'v2.' + key])
  write(db, crypto.randomUUID(), [
    ['views', '/profile'],
    ['navigation', 'Site navigation']
  ])
  const data = aggregate(dates, now, [db, rss])
  expect(data.spa).toBe(1)
  expect(data.documents).toBe(0)
  expect(data.delivery.rejected).toBe(24)
  expect(Object.keys(data.details)).toEqual([...detailKeys])
  expect(Object.values(data.details).every((n) => n === 1)).toBeTrue()
  expect(data.detailsSince).toBeGreaterThan(0)
  clean(rss, now + 91 * day)
  expect(aggregate(dates, now, [db, rss]).details.serverError).toBe(0)
  db.close()
  rss.close()
})

test('analytics URLs round-trip allowed filters and only send valid UTC ranges', () => {
  const today = '2027-01-02'
  const read = (s: string) => readFilters(new URLSearchParams(s), today)
  const selection = read('from=2026-12-31&to=2027-01-01&tab=publishers&rank=posts&metric=redirects')
  expect(selection).toEqual({
    range: { from: '2026-12-31', to: '2027-01-01' },
    tab: 'Publishers',
    rank: 'posts',
    metric: 'redirects'
  })
  expect(read(query(selection))).toEqual(selection)
  expect(query(read('days=27&rank=constructor&metric=__proto__&tab=wrong&secret=ignored'))).toBe('')
  expect(read('days=90&tab=coverage').range).toEqual({ days: 90 })
  expect(read('from=2026-12-32&to=2027-01-01').range).toEqual({ days: 7 })
  expect(dateIssue('2026-10-05', today, today)).toBe('')
  expect(dateIssue('2026-10-05', today, '2027-01-03')).toContain('90 UTC')
  expect(dateIssue('2027-01-02', '2027-01-01', today)).toContain('end date')
  expect(lastWeek('2027-01-04')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
  expect(lastWeek('2027-01-03')).toEqual({ from: '2026-12-21', to: '2026-12-27' })
})
