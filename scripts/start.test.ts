import { expect, test } from 'bun:test'
import { collection, daily, resource } from '../web/app/start/learning/content'
import { dayNumber, defaults, parsePreferences, options } from '../web/app/start/preferences'
import { layout, presets, move, widgetIds } from '../web/app/start/widget-registry'
import { exportStart, previewStart, parts } from '../web/app/start/transfer'
import { updateBuckets } from '../web/app/start/activity'
import { mergeLinks, packs } from '../web/app/start/shortcuts'

test('stable daily rotation covers an entire month and four weekly challenge cycles', () => {
  for (const interests of [
    [],
    ['Systems'],
    ['AI', 'Databases'],
    ['Programming', 'Backend', 'Systems', 'Infrastructure']
  ]) {
    const rows = Array.from({ length: 30 }, (_, i) => daily(20819 + i, interests))
    expect(new Set(rows.map((r) => r.topic.id)).size).toBe(30)
    expect(new Set(rows.map((r) => r.quiz.id)).size).toBe(30)
    expect(new Set(rows.slice(0, 28).map((r) => r.challenge.id)).size).toBe(28)
    expect(new Set(rows.slice(0, 14).map((r) => r.paper.id)).size).toBe(14)
    rows.forEach((r, i) => {
      expect(r).toEqual(daily(20819 + i, interests))
      expect(r.challenge.weekday).toBe((20819 + i + 3) % 7)
      expect(r.quiz.topic).toBe(r.topic.id)
      expect(r.topic.resources.every((id) => !!resource(id))).toBe(true)
    })
  }
  expect(dayNumber(new Date(2026, 2, 9)) - dayNumber(new Date(2026, 2, 8))).toBe(1)
  expect(dayNumber(new Date(2026, 10, 2)) - dayNumber(new Date(2026, 10, 1))).toBe(1)
  expect(daily(1, [], 'removed').topic).toBe(daily(1, []).topic)
  expect(
    daily(
      1,
      [],
      '',
      collection.papers.map((p) => p.url)
    ).paper
  ).toBeUndefined()
})
test('personal preferences and imports validate before replacement', () => {
  for (const name of Object.keys(presets)) {
    const state = { ...defaults, layout: layout(name), insights: true }
    const file = exportStart(state, parts)
    expect(file).not.toContain('history')
    expect(previewStart(file, defaults, false).patch).toEqual(
      options.parse({ ...previewStart(file, defaults, false).patch })
    )
    expect(previewStart(file, defaults, true).patch.links).toHaveLength(defaults.links.length)
    expect(previewStart(file, defaults, true).patch.layout).toEqual(state.layout)
  }
  const file = exportStart(defaults, ['layout'])
  expect(Object.keys(previewStart(file, defaults, true).patch)).toEqual(['layout'])
  expect(() => previewStart(file.replace('"version": 1', '"version": 7'), defaults, true)).toThrow()
  for (const url of [
    'javascript:alert(1)',
    'https://username@site.local/',
    'https://name:pw@example.test',
    'data:text/plain,hidden',
    'file:///home/test',
    'not a url'
  ]) {
    expect(() =>
      previewStart(
        JSON.stringify({
          format: 'csbuddy-start',
          version: 1,
          data: { links: [{ name: 'test', url }] }
        }),
        defaults,
        false
      )
    ).toThrow()
  }
  const legacy = JSON.stringify({
    ...defaults,
    layout: { ...defaults.layout, order: ['reading', 'retired'] }
  })
  const migrated = parsePreferences(legacy)
  expect(migrated.layout.order).toHaveLength(widgetIds.length)
  expect(migrated.layout.order[0]).toBe('reading')
  expect(move(['x', 'y', 'z'], 0, 2)).toEqual(['y', 'z', 'x'])
  expect(move(['x', 'y', 'z'], 0, -1)).toEqual(['x', 'y', 'z'])
  expect(mergeLinks(packs.Backend, packs.Backend)).toEqual(packs.Backend)
})
test('overlapping learning records are visible before merging or replacing', () => {
  const id = collection.quizzes[0].id
  const local = {
    ...defaults,
    progress: { ...defaults.progress, quizzes: [{ day: 1, id, answer: 1 }] }
  }
  const remote = {
    ...defaults,
    progress: { ...defaults.progress, quizzes: [{ day: 1, id, answer: 2 }] }
  }
  const text = exportStart(remote, ['progress'])
  const merge = previewStart(text, local, true)
  const replace = previewStart(text, local, false)
  expect(merge.overlap).toEqual(['quizzes/' + id + '/1'])
  expect(merge.patch.progress).toEqual(local.progress)
  expect(replace.overlap).toEqual(merge.overlap)
  expect(replace.patch.progress).toEqual(remote.progress)
  expect(() => previewStart(text, local, false, new Set())).toThrow()
})
test('insights count explicit changes once and forget stale buckets', () => {
  const one = updateBuckets([], 1, 'read', ['a', 'b'], true)
  const twice = updateBuckets(one, 1, 'read', ['a'], true)
  expect(twice[0].read).toEqual(['a', 'b'])
  expect(updateBuckets(twice, 1, 'read', ['a'], false)[0].read).toEqual(['b'])
  expect(updateBuckets(twice, 29, 'done', ['b'], true)).toHaveLength(1)
  expect(updateBuckets(twice, 28, 'done', ['a'], true)).toHaveLength(2)
})
import { candidate, rank, subjects, report } from '../web/app/discovery/trend-data'
import { Database } from 'bun:sqlite'
test('publisher diversity, rolling expiry, syndication and title boundaries', () => {
  const now = 1800000000000
  const post = (domain: string, offset: number, story?: number) =>
    candidate({
      title: 'Postgres on k8s',
      url: 'https://news.' + domain + '/' + offset,
      source: { name: domain, url: 'https://' + domain, topic: 'Databases' },
      published: new Date(now - offset).toISOString(),
      story,
      expiresAt: now + 3000
    })
  const input = ['one.com', 'two.com', 'three.com'].map((name, i) => post(name, i + 1, i))
  expect(
    rank([post('one.com', 1), post('one.com', 2), post('one.com', 3)], '24h', now).topics
  ).toEqual([])
  expect(rank([...input.slice(0, 2), post('three.com', 4, 1)], '24h', now).topics).toEqual([])
  const result = rank([...input, post('more.one.com', 4)], '24h', now)
  expect(result.topics).toHaveLength(2)
  expect(result.topics[0].count).toBe(3)
  expect(result.topics[0].change).toBeNull()
  expect(result.validUntil).toBe(now + 3000)
  expect(rank(input, '24h', now + 3000).topics).toEqual([])
  expect(subjects('Why fans react as they go home')).toEqual([])
  expect(subjects('JavaScript for the Go runtime')).toEqual(['JavaScript', 'Go'])
  expect(subjects('SQLITE and PostgreSQL')).toEqual(['SQLite', 'PostgreSQL'])
  expect(subjects('A Java developer explores C++ and C#')).toContain('C++')
})
test('feed and time changes invalidate trend cursors and publisher removals', () => {
  const db = new Database(':memory:')
  try {
    db.run('CREATE TABLE publications(slot INTEGER, version TEXT,manifest TEXT)')
    db.run('CREATE TABLE articles(id INTEGER, payload TEXT)')
    db.run('CREATE TABLE positions(id INTEGER, article INTEGER, slot INTEGER)')
    db.run('CREATE TABLE discovery_dates(item INTEGER, stamp INTEGER, expires INTEGER)')
    db.run('CREATE TABLE rss_story_members(slot INTEGER, position INTEGER, story INTEGER)')
    const now = Date.now()
    db.run("INSERT INTO publications VALUES(1,'v1',?)", [
      JSON.stringify({ version: 'v1', updated: new Date(now).toISOString() })
    ])
    for (let i = 1; i <= 16; i++) {
      const stamp = now - i * 1000
      const url = 'https://source' + i + '.com/'
      db.run('INSERT INTO articles VALUES (?,?)', [
        i,
        JSON.stringify({
          url,
          title: 'Docker ' + i,
          source: { url, name: 'Source ' + i, topic: 'DevOps' },
          summary: 'never expose',
          published: new Date(stamp).toISOString()
        })
      ])
      db.run('INSERT INTO positions VALUES(?,?,1)', [i, i])
      db.run('INSERT INTO discovery_dates VALUES(?,?,?)', [i, stamp, now + 10000])
    }
    const first = report(db, '24h', undefined, 0, undefined, now)
    if (typeof first === 'number') throw Error()
    expect(first.topics[0].count).toBe(16)
    const next = report(db, '24h', 'Docker', 12, first.version, now)
    if (typeof next === 'number') throw Error()
    expect(next.rows.length).toBe(4)
    expect(JSON.stringify(next)).not.toContain('never expose')
    expect(report(db, '7d', 'Docker', 12, first.version, now)).toBe(409)
    db.run("UPDATE publications SET version='v2',manifest=?", [JSON.stringify({ version: 'v2' })])
    db.run('DELETE FROM positions WHERE id=1')
    expect(report(db, '24h', 'Docker', 12, first.version, now)).toBe(409)
    expect(report(db, '24h', undefined, 0, undefined, now)).toMatchObject({
      topics: [{ count: 15 }]
    })
    expect(report(db, '24h', undefined, 0, undefined, now + 10000)).toMatchObject({ topics: [] })
  } finally {
    db.close()
  }
})
