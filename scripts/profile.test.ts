import {
  sharedSelection,
  sharedEntries,
  reorder,
  transferItems,
  markdown
} from '../web/app/profile/collection-actions'
import type { Reference } from '../web/app/profile/local'
import { expect, test } from 'bun:test'
import { balance, classifyPost, language, labels } from '../web/app/profile/model'
import { backup } from '../web/app/profile/backup'
import { initial, opml, settings } from '../web/app/profile/local'
import { suggestTechnology } from '../shared/search'
import { editorialWarnings, validateFacts } from './catalog-validation'

function story(i: number, host = 'shared.example') {
  const url = 'https://' + host + '/' + i
  return classifyPost({
    url,
    title: 'Using PostgreSQL with Docker',
    published: null,
    summary: 'private excerpt',
    webOnly: true,
    source: { url, name: 'Author ' + i, topic: 'Mobile' }
  })
}
test('diversity prioritizes one post per source and limits hosts without dropping items', () => {
  const rows = [
    story(1),
    story(1),
    ...Array.from({ length: 15 }, (_, i) => story(i + 2)),
    ...Array.from({ length: 10 }, (_, i) => story(i, i + '.example'))
  ]
  const result = balance(rows)
  expect(result.length).toBe(rows.length)
  expect(new Set(result.slice(0, 12).map((r) => r.source.url)).size).toBe(12)
  expect(result.slice(0, 12).filter((r) => r.domain === 'shared.example')).toHaveLength(2)
  expect(new Set(result.slice(0, 11).map((r) => r.domain)).size).toBe(11)
  expect(balance(rows.slice(0, 4))).toHaveLength(4)
})
test('article signals are independent from publisher topic and omit restricted excerpts', () => {
  expect(story(1).tags).toEqual(['Databases', 'Infrastructure'])
  expect(story(1).summary).toBe('')
  expect(classifyPost({ ...story(1), summary: 'Permitted excerpt' }).summary).toBe(
    'Permitted excerpt'
  )
  expect(language('How to use the terminal')).toBe('English')
  expect(language('Cómo validar la fecha del archivo en los sistemas')).toBe('Spanish')
  expect(language('K8s 101')).toBe('Unknown')
  expect(labels('Beginner exercises in the browser without signing in')).toEqual([
    'Beginner',
    'Browser',
    'No account',
    'Practice'
  ])
  expect(suggestTechnology('postgreql')).toBe('PostgreSQL')
  expect(suggestTechnology('PostgreSQL')).toBeUndefined()
})
test('backups restrict URLs, discard foreign keys and escape OPML text', () => {
  const data = {
    version: 2,
    settings: initial,
    resources: [],
    pins: [],
    view: 'grid',
    stacked: true,
    infinite: false,
    reader: { saved: [], view: 'list', infinite: false, savedViews: [] }
  }
  const collections = [{ name: 'Systems', urls: ['https://example.com/'] }]
  const legacy = { ...initial, collections, done: ['https://example.com/'] }
  expect(settings.parse(legacy)).toEqual({ ...initial, collections })
  expect(backup.parse({ ...data, settings: legacy }).settings).toEqual({ ...initial, collections })
  expect(backup.parse({ ...data, token: 'private' })).toEqual(backup.parse(data))
  expect(backup.safeParse({ ...data, pins: [{ href: '//example.com', label: 'a' }] }).success).toBe(
    false
  )
  expect(settings.safeParse({ ...initial, follows: ['javascript:alert(1)'] }).success).toBe(false)
  expect(
    opml([
      {
        url: 'https://example.com/',
        feed: 'https://example.com/feed',
        name: 'A & "B"',
        topic: 'CS'
      }
    ])
  ).toContain('A &amp; &quot;B&quot;')
})
test('editorial review catches repeated middle sentences', () => {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    url: 'https://example.com/' + i,
    description: 'Intro',
    summary: i + '. This middle sentence should be flagged for editorial review. Ending ' + i + '.'
  }))
  expect(editorialWarnings(rows).repeated).toHaveLength(1)
})

test('resource facts must match the catalog, type and vocabulary', () => {
  const catalog = new Map([
    ['https://example.org/', { status: 'reviewed' as const, date: '2026-05-17' }]
  ])
  const check = (row: unknown) => validateFacts({ 'https://example.org/': row }, catalog)
  check({ access: 'No account', level: ['Beginner'], setup: ['Browser', 'Local'] })
  expect(() =>
    validateFacts({ 'https://unknown.example/': { access: 'No account' } }, catalog)
  ).toThrow()
  for (const invalid of [
    null,
    [],
    {},
    { a: 'Beginner' },
    { setup: ['Beginner'] },
    { access: ['No account'] },
    { language: [] },
    { level: ['Advanced', 'Advanced'] },
    { level: 'Beginner' },
    { maintenance: 'Unchecked' }
  ])
    expect(() => check(invalid)).toThrow()
})

test('mixed sharing preserves order, omits personal links and rejects invalid external URLs', () => {
  const post: Reference = {
    url: 'https://example.org/entry?id=1&lang=en',
    name: '<title> 🐬',
    kind: 'post'
  }
  const link: Reference = { url: 'https://secret.example/', name: 'Private', kind: 'link' }
  const resource = {
    url: 'https://example.org/',
    name: 'Demo',
    kind: 'resource' as const,
    slug: 'demo',
    price: 'free',
    topic: 'SQL',
    labels: ['Browser']
  }
  const rows = [post, resource, link]
  const entries = new Map(rows.map((r) => [r.url, r]))
  const shared = sharedSelection([...entries.keys()], entries)
  expect(shared.skipped).toBe(1)
  expect(sharedSelection([resource.url], entries, new Set([resource.url])).size).toBe(0)
  expect(shared.posts).toBe(1)
  expect(shared.fragment).not.toContain('secret')
  const parts = new URLSearchParams(shared.fragment)
  for (const url of ['javascript:alert(1)', 'http://a:b@example.org', 'file:///home', post.url])
    parts.append('post', JSON.stringify([url, 'Invalid']))
  parts.append('post', '{')
  parts.append('item', 'unknown')
  expect(sharedEntries([...parts], [resource])).toEqual([
    { ...post, topic: 'example.org' },
    resource
  ])
  const exported = markdown({ name: 'Links', urls: [...entries.keys()] }, entries)
  expect(exported).toContain('&lt;title&gt;')
  expect(exported).not.toContain('<title>')
  expect(exported).toContain('secret.example')
})

test('move, copy and reordering preserve manual order without dropping duplicates across collections', () => {
  const src = { name: 'from', urls: ['a', 'b', 'c'] }
  const dst = { name: 'to', urls: ['b', 'd'] }
  const prefs = { ...initial, collections: [src, dst] }
  expect(reorder(src.urls, 'b', 1)).toEqual(['a', 'c', 'b'])
  expect(reorder(src.urls, 'a', -1)).toBe(src.urls)
  expect(transferItems(prefs, 'from', 'to', ['c', 'a', 'unknown'], false).collections).toEqual([
    src,
    { ...dst, urls: ['b', 'd', 'a', 'c'] }
  ])
  expect(transferItems(prefs, 'from', 'to', ['b', 'c'], true).collections).toEqual([
    { ...src, urls: ['a'] },
    { ...dst, urls: ['b', 'd', 'c'] }
  ])
  expect(transferItems(prefs, 'from', 'missing', ['a'], true)).toBe(prefs)
  expect(transferItems(prefs, 'from', 'from', ['a'], true)).toBe(prefs)
})
