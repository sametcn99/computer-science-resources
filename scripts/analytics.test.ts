import { expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { clean, initialize, write, day, hour, excluded } from '../web/app/metrics/store'
import { aggregate, period, iso } from '../web/app/metrics/summary'
import { parse, byPath } from '../web/app/metrics/input'
const now = Date.now()
const dates = period(new URLSearchParams(), now)!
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
  write(rss, crypto.randomUUID(), [['clicks', 'RSS detail']])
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
    ['navigation', 'Document load']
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
  write(db, crypto.randomUUID(), [['clicks', 'RSS detail']], undefined, today - day)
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
