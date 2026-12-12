import { expect } from 'bun:test'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { selectSources, sites } from '../catalog'
import { reloadRules, rules } from '../rss/rules'
import { openStore } from '../rss/store'
import { parseFeed } from '../rss/feeds'
import { current } from '../../shared/rss/publication'

const inventory = await sites()
const resource = inventory.find(
  (row) =>
    !rules.catalogOnly.has(row.url) &&
    !rules.pins.has(row.url) &&
    !rules.sources.pinnedOnlyTopics.includes(row.topic)
)!
const base = mkdtempSync(tmpdir() + '/csbuddy-rules-')
const dir = base + '/rss'
const feedUrl = 'https://journal.example.org/feed'
const host = new URL(feedUrl).hostname
const now = Date.now()
let db = openStore(base, selectSources([resource]), now)
const apply = () => {
  const previous = db
  db = openStore(base, selectSources([resource]), now)
  previous.close()
}
const reload = () => reloadRules(inventory, apply, dir)
const write = (name: string, data: unknown) =>
  writeFileSync(dir + '/' + name + '.json', JSON.stringify(data))
const state = () => db.query('SELECT etag,due FROM feeds WHERE url=?').get(feedUrl)
try {
  cpSync('data/rss', dir, { recursive: true })
  expect(reload()).toBe(false)
  const sources = await Bun.file(dir + '/sources.json').json()
  const pin = { url: resource.url, feedUrl }
  sources.pins.push(pin)
  write('sources', sources)
  expect(reload()).toBe(true)
  expect(db.rows[0].feedUrl).toBe(feedUrl)
  const item = {
    title: 'Example',
    url: 'https://journal.example.org/story',
    summary: 'Story',
    published: new Date(now - 1000).toISOString()
  }
  db.run('UPDATE feeds SET etag=?,due=?,posts=?', ['v1', now + 60000, JSON.stringify([item])])
  const publishers = await Bun.file(dir + '/publishers.json').json()
  const pageHost = new URL(resource.url).hostname
  publishers.publishers = publishers.publishers.filter((p: { host: string }) => p.host !== pageHost)
  publishers.publishers.push({
    host: pageHost,
    url: 'https://journal.example.org/',
    name: 'Journal',
    topic: resource.topic
  })
  write('publishers', publishers)
  expect(reload()).toBe(true)
  expect(current(db).initial[0].source.name).toBe('Journal')
  expect(state()).toEqual({ etag: 'v1', due: now + 60000 })
  const filters = await Bun.file(dir + '/filters.json').json()
  filters.sections.push({ hosts: [host], includePath: '^/engineering/' })
  write('filters', filters)
  expect(reload()).toBe(true)
  expect(state()).toEqual({ etag: null, due: 0 })
  const xml = '<rss><channel><item><title>Example</title><link>/story</link></item></channel></rss>'
  expect(parseFeed(xml, new URL(feedUrl))).toEqual([])
  db.run("UPDATE feeds SET failures=1,etag='v2',due=?", [now + 3600000])
  filters.exclude.push({ hosts: [host], title: '^Example$' })
  write('filters', filters)
  expect(reload()).toBe(true)
  expect(current(db).count).toBe(0)
  expect(state()).toEqual({ etag: null, due: now + 3600000 })

  const version = rules.version
  for (const bad of [
    { ...sources, pins: [...sources.pins, pin] },
    { ...sources, pins: [{ ...pin, url: 'https://missing.example.org/' }] },
    { ...sources, pins: [{ ...pin, feedUrl: 'http://journal.example.org/' }] },
    { ...sources, pins: [{ ...pin, datedIndex: '[' }] },
    { ...sources, unknown: true },
    { ...sources, $schema: 'wrong.json' }
  ]) {
    write('sources', bad)
    expect(reload).toThrow()
    expect(rules.version).toBe(version)
    expect(db.rows[0].feedUrl).toBe(feedUrl)
  }
  sources.pins.pop()
  write('sources', sources)
  expect(() =>
    reloadRules(
      inventory,
      () => {
        throw Error('failed to apply')
      },
      dir
    )
  ).toThrow('failed to apply')
  expect(rules.version).toBe(version)
  expect(reload()).toBe(true)
  expect(state()).toBeNull()
  expect(db.query('SELECT feed FROM sources').get()).toEqual({ feed: null })
  sources.catalogOnly.push(resource.url)
  write('sources', sources)
  expect(
    reloadRules(
      inventory,
      () => {
        expect(selectSources([resource])).toHaveLength(0)
      },
      dir
    )
  ).toBe(true)
} finally {
  db.close()
  reloadRules(inventory, () => {})
  rmSync(base, { recursive: true, force: true })
}
console.log(
  'Verified JSON-only RSS reload, parser cache, retry preservation and invalid edit recovery.'
)
