import { expect, test } from 'bun:test'
import moves from '../data/resource-moves.json'
import { migrateLibrary } from '../web/app/profile/moves'
import { createHash } from 'node:crypto'
import { contents, downloadable, readBackup, revision } from '../web/app/profile/backup'
import { replaceStored } from '../web/app/profile/restore'
import { library } from './backup-fixture'
import { initial, legacyFields } from '../web/app/profile/local'
import { useReader } from '../web/app/rss/state'
import { usePreferences } from '../web/app/store'

test('new persisted store fields must have a corresponding backup field', () => {
  function fields(value: object) {
    return Object.entries(value)
      .filter(([, v]) => typeof v !== 'function')
      .map(([k]) => k)
      .sort()
  }
  const { settings, reader, resources, ...rest } = library
  expect(fields(initial)).toEqual(fields(settings))
  expect(fields(useReader.getState())).toEqual(fields(reader))
  expect(fields(usePreferences.getState())).toEqual(fields({ ...rest, saved: resources }))
})

const file = revision(library)
const read = (value: unknown) => readBackup(JSON.stringify(value), library).data
test('v5 round-trips every field, including ordered lists, Unicode, snapshot data and history', () => {
  expect(read(file)).toEqual(library)
  expect(contents(file)).toEqual(library)
  expect(read(Object.fromEntries(Object.entries(file).reverse()))).toEqual(library)
  const { checksum, ...body } = file
  const canonical = (value: unknown): string => {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
    if (value && typeof value === 'object')
      return (
        '{' +
        Object.keys(value)
          .sort()
          .map((k) => JSON.stringify(k) + ':' + canonical(Reflect.get(value, k)))
          .join(',') +
        '}'
      )
    return JSON.stringify(value)
  }
  expect(checksum).toBe(createHash('sha256').update(canonical(body)).digest('hex'))
})
test('v3 files validate before migration and complete files recover without a readable library', () => {
  const { readAt, ...reader } = library.reader
  const settings = Object.fromEntries(
    Object.keys(legacyFields).map((k) => [k, Reflect.get(library.settings, k)])
  )
  const body = {
    ...library,
    settings,
    reader,
    format: 'csbuddy-library',
    version: 3,
    exportedAt: file.exportedAt
  }
  const hash = createHash('sha256')
    .update(
      JSON.stringify(body, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
          : v
      )
    )
    .digest('hex')
  const old = { ...body, checksum: hash }
  expect(readBackup(JSON.stringify(old)).data).toEqual({
    ...library,
    settings: { ...initial, ...settings },
    reader: { ...reader, readAt: {} }
  })
  expect(() => read({ ...old, view: 'grid' })).toThrow(/Checksum/)
  expect(readBackup(JSON.stringify(file)).data).toEqual(library)
  for (const version of [1, 2])
    expect(() => readBackup(JSON.stringify({ version }))).toThrow(/Recovery requires/)
})
test('reject tampered, incomplete, unknown and oversized backups', () => {
  for (const v of [null, [], {}, '5', 6, 0]) {
    expect(() => read({ ...file, version: v })).toThrow()
  }
  expect(() => read({ ...file, view: 'grid' })).toThrow(/Checksum/)
  expect(() => read({ ...file, exportedAt: '2025-01-01T00:00:00.000Z' })).toThrow(/Checksum/)
  expect(() => read({ ...file, checksum: '0'.repeat(64) })).toThrow(/Checksum/)
  expect(() => read({ ...file, extra: true })).toThrow()
  for (const field of Object.keys(file))
    expect(() => read({ ...file, [field]: undefined })).toThrow()
  for (const field of Object.keys(file.settings))
    expect(() =>
      revision({ ...library, settings: { ...library.settings, [field]: undefined } })
    ).toThrow()
  for (const field of Object.keys(file.reader))
    expect(() =>
      revision({ ...library, reader: { ...library.reader, [field]: undefined } })
    ).toThrow()
  expect(() => readBackup('{', library)).toThrow()
  expect(() => readBackup('ş'.repeat(10_000_001), library)).toThrow(/20 MB/)
})
test('reject malformed nested fields, unsafe destinations and conflicting identifiers before signing', () => {
  const bad = 'javascript:alert(1)'
  const saved = library.reader.saved[0]
  const view = library.reader.savedViews[0]
  const url = library.resources[0]
  const snap = library.snapshots[url]
  for (const patch of [
    { resources: [url, url] },
    {
      settings: { ...library.settings, notes: { [bad]: Object.values(library.settings.notes)[0] } }
    },
    { settings: { ...library.settings, custom: [{ ...library.settings.custom[0], url: bad }] } },
    {
      settings: {
        ...library.settings,
        items: { [library.resources[1]]: library.settings.items[url] }
      }
    },
    {
      settings: {
        ...library.settings,
        recent: [...library.settings.recent, ...library.settings.recent]
      }
    },
    { reader: { ...library.reader, readAt: { [url]: 1 } } },
    { resources: [] },
    { settings: { ...library.settings, domains: [false] } },
    { settings: { ...library.settings, collections: [{ name: 'Test', urls: [bad] }] } },
    { settings: { ...library.settings, collections: Array(2).fill({ name: 'X', urls: [] }) } },
    { settings: { ...library.settings, follows: ['https://user:pass@example.org/'] } },
    { settings: { ...library.settings, sessionKey: 'secret' } },
    { pins: [{ label: 'Invalid', href: '/resources/../settings' }] },
    { reader: { ...library.reader, read: [bad] } },
    { reader: { ...library.reader, saved: [saved, saved] } },
    { reader: { ...library.reader, savedViews: [view, view] } },
    {
      reader: {
        ...library.reader,
        savedViews: [{ ...view, filters: { ...view.filters, sources: [bad] } }]
      }
    },
    {
      reader: {
        ...library.reader,
        saved: [{ ...saved, discussion: { ...saved.discussion, url: bad } }]
      }
    },
    { reader: { ...library.reader, saved: [{ ...saved, publisherUrl: bad }] } },
    { reader: { ...library.reader, saved: [{ ...saved, source: { ...saved.source, url: bad } }] } },
    { snapshots: { [url]: { ...snap, row: { ...snap.row, url: library.resources[1] } } } },
    { snapshots: { [url]: { ...snap, row: { ...snap.row, slug: '../other' } } } }
  ])
    expect(() => revision({ ...library, ...patch } as typeof library)).toThrow()
})
test('v2 honors explicit empty history and preserves missing history and matching snapshots', () => {
  const {
    snapshots,
    reader: { readAt, ...reader },
    ...v2
  } = library
  const old = {
    version: 2,
    ...v2,
    reader: { ...reader, read: undefined },
    settings: { ...v2.settings, done: [], words: undefined }
  }
  expect(read(old)).toEqual({ ...library, settings: { ...library.settings, words: [] } })
  expect(read({ ...old, reader: { ...reader, read: [] } }).reader.read).toEqual([])
  expect(read({ ...old, resources: [] }).snapshots).toEqual({})
  expect(() => read({ ...old, reader: { ...reader, saved: [{}] } })).toThrow()
})
test('v1 merges by URL, preserves local fields and does not replace an existing post', () => {
  const url = 'https://new.example/'
  const legacy = {
    version: 1,
    resources: [url, url, ...library.resources],
    posts: [{ ...library.reader.saved[0], title: 'Changed' }]
  }
  expect(read(legacy)).toEqual({ ...library, resources: [...library.resources, url] })
  expect(() =>
    read({ ...legacy, posts: [{ ...legacy.posts[0], publisherUrl: 'file:///bad' }] })
  ).toThrow()
})
test('every failed storage write rolls back byte-for-byte, including previously missing keys', () => {
  for (const failAt of [1, 2, 3]) {
    const original = new Map([
      ['a', 'existing'],
      ['c', 'old'],
      ['unrelated', 'untouched']
    ])
    const store = new Map(original)
    let writes = 0
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => store.delete(k),
      setItem: (k: string, v: string) => {
        if (++writes === failAt) throw Error('quota')
        store.set(k, v)
      }
    }
    expect(() => replaceStored(storage, { a: 'x', b: 'new', c: 'longer than old' })).toThrow(
      /unchanged/
    )
    expect(store).toEqual(original)
  }
})

test('every catalog resource can be exported and restored as a saved snapshot', async () => {
  const { editorial } = await import('../shared/editorial-catalog')
  // The live resource store retains the 150 most recent snapshots.
  expect(editorial.length).toBeGreaterThan(0)
  for (let offset = 0; offset < editorial.length; offset += 150) {
    const rows = editorial.slice(offset, offset + 150)
    const batch = {
      ...library,
      resources: rows.map((r) => r.url),
      snapshots: Object.fromEntries(rows.map((row) => [row.url, { row, at: 123 }]))
    }
    expect(read(revision(batch))).toEqual(JSON.parse(JSON.stringify(batch)))
  }
}, 30000)

test('file downloads retain permitted fields and never export reader-only excerpts', () => {
  const original = structuredClone(library)
  original.reader.saved[0].webOnly = true
  const full = revision(original)
  const safe = downloadable(full)
  const { webOnly, ...allowed } = original.reader.saved[0]
  expect(read(safe)).toEqual({
    ...original,
    reader: { ...original.reader, saved: [{ ...allowed, summary: '' }] }
  })
  expect(full.reader.saved[0].summary).toBe('Example')
  expect(() => downloadable({ ...full, checksum: '0'.repeat(64) })).toThrow()
  expect(() => downloadable({ ...file, checksum: '0'.repeat(64) })).toThrow(/Checksum/)
  expect(downloadable(file)).toBe(file)
})

test('verified catalog moves preserve notes, membership, history and integrity across restores', () => {
  const { previous, current, toSlug } = moves[0]
  const [original, other] = library.resources
  const from = JSON.parse(JSON.stringify(library).replaceAll(original, previous)) as typeof library
  from.settings.follows = [previous, current]
  from.settings.muted = [previous]
  from.settings.quietBylines = ['Ada · ' + previous]
  from.settings.bylines = ['Ren · Lee · ' + previous, 'Ren · Lee · ' + current]
  from.settings.snoozed = { [previous]: 35, [current]: 10 }
  from.reader.saved[0].source.url = previous
  from.reader.savedViews[0].filters.sources = [previous, current]
  const old = revision(from)
  const data = read(old)
  expect(data.resources).toEqual([current, other])
  expect(data.snapshots[current].row.url).toBe(current)
  expect(data.snapshots[current].row.slug).toBe(toSlug)
  expect(data.snapshots[current].row.canonicalSlug).toBe(toSlug)
  expect(data.snapshots[previous]).toBeUndefined()
  expect(data.settings.collections[0].urls).toEqual([current, other])
  expect(data.settings.items[current].slug).toBe(toSlug)
  expect(data.settings.notes[current]).toEqual(from.settings.notes[previous])
  expect(data.settings.recent[0].url).toBe(current)
  expect(data.settings.compared[0].slug).toBe(toSlug)
  expect(data.settings.follows).toEqual([current])
  expect(data.settings.muted).toEqual([current])
  expect(data.settings.snoozed).toEqual({ [current]: 35 })
  expect(data.settings.bylines).toEqual(['Ren · Lee · ' + current])
  expect(data.settings.quietBylines).toEqual(['Ada · ' + current])
  expect(data.reader.saved[0].source.url).toBe(current)
  expect(data.reader.saved[0].url).toBe(library.reader.saved[0].url)
  expect(data.reader.savedViews[0].filters.sources).toEqual([current])
  expect(migrateLibrary(data)).toEqual(data)
  expect(read(revision(data))).toEqual(data)
  expect(from.resources[0]).toBe(previous)
  expect(() => read({ ...old, settings: { ...old.settings, follows: [current] } })).toThrow(
    /Checksum/
  )
  const {
    snapshots,
    reader: { readAt, ...reader },
    ...body
  } = from
  const v2 = { version: 2, ...body, reader }
  expect(readBackup(JSON.stringify(v2), data).data.snapshots).toEqual(data.snapshots)
  expect(() => read({ ...v2, resources: [previous, previous] })).toThrow(/Duplicate/)
})

test('moving a listing never overwrites an existing note or rewrites a personal URL', () => {
  const { previous, current } = moves[0]
  const from = structuredClone(library)
  const note = Object.values(from.settings.notes)[0]
  from.settings.notes = { [previous]: note, [current]: { ...note, body: 'Separate note' } }
  from.settings.collections[0].urls = [previous, current]
  from.resources = [previous, current]
  from.snapshots = {}
  const data = read(revision(from))
  expect(data.settings.notes).toEqual(from.settings.notes)
  expect(data.resources).toEqual([current])
  expect(data.settings.collections[0].urls).toEqual([current])
  from.settings.custom[0].url = previous
  expect(read(revision(from)).settings.collections[0].urls).toEqual([previous, current])
  expect(read(revision(from)).settings.custom).toEqual(from.settings.custom)
})
test('frozen v4 checksums and v1–v4 imports preserve an independent ordered queue', () => {
  const queued = {
    url: 'https://example.org/b',
    title: 'Second article',
    publisher: 'Example',
    queuedAt: Date.parse('2026-12-01T00:00:00Z')
  }
  const data = {
    ...library,
    settings: {
      ...library.settings,
      queue: [queued, { ...queued, url: 'https://example.org/a', title: 'First article' }]
    }
  }
  const full = revision(data)
  expect(read(full)).toEqual(data)
  expect(readBackup(JSON.stringify(full)).data.settings.queue).toEqual(data.settings.queue)
  expect(() =>
    read({ ...full, settings: { ...full.settings, queue: full.settings.queue.toReversed() } })
  ).toThrow(/Checksum/)
  const { queue, ...settings } = data.settings
  const {
    snapshots,
    reader: { readAt, ...reader },
    ...v2
  } = library
  const body = {
    ...library,
    settings,
    format: 'csbuddy-library',
    version: 4,
    exportedAt: '2026-12-01T00:00:00.000Z'
  }
  function signed(old: object) {
    const canonical = JSON.stringify(old, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]])
          )
        : v
    )
    return { ...old, checksum: createHash('sha256').update(canonical).digest('hex') }
  }
  const fourth = signed(body)
  const third = signed({
    ...body,
    version: 3,
    reader,
    settings: Object.fromEntries(
      Object.keys(legacyFields).map((k) => [k, Reflect.get(settings, k)])
    )
  })
  for (const sample of [
    { version: 1, resources: [], posts: [] },
    { ...v2, settings, version: 2, reader },
    third,
    fourth
  ]) {
    expect(readBackup(JSON.stringify(sample), data).data.settings.queue).toEqual(queue)
  }
  expect(readBackup(JSON.stringify(fourth)).data.settings.queue).toEqual([])
  expect(() => read({ ...fourth, view: 'grid' })).toThrow(/Checksum/)
  expect(() => read(signed({ ...body, settings: { ...settings, queue } }))).toThrow()
  for (const invalid of [
    [{ ...queued, url: 'javascript:alert(1)' }],
    [{ ...queued, publisherUrl: 'file:///bad' }],
    [{ ...queued, publisherUrl: 'https://user:pass@example.org/' }],
    [{ ...queued, summary: 'Restricted excerpt' }],
    [{ ...queued, queuedAt: -1 }],
    [queued, queued],
    [queued, { ...queued, url: queued.url + '?utm_source=site' }]
  ])
    expect(() => revision({ ...data, settings: { ...settings, queue: invalid } })).toThrow()
})
