import { expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { type Guild, type Interaction, ChannelType } from 'discord.js'
import { Catalog, defaults, loadCatalog } from '../filters'
import { Store } from '../store'
import { render, welcome, icons } from '../messages'
import { ranking, deliver } from '../publisher'
import { Draft, change, modal, panel } from '../panels'
import { joined } from '../client'
import { command } from '../commands'
import { interact } from '../interactions'
import { discordInvite } from '../../shared/discord-bot'
import type { Post } from '../../shared/rss/posts'

const instant = Date.parse('2026-12-13T12:00Z')
const source = 'https://example.org/'
function post(id: number, subtopic = 'Databases'): Post {
  return {
    articleId: 'id' + id,
    title: 'SQL indexes ' + id,
    summary: 'Database design',
    published: new Date(instant).toISOString(),
    url: source + id,
    expiresAt: instant + 86400000,
    source: { url: source, name: 'DB Journal', topic: 'Blogs', subtopic }
  }
}
function fixture(path = ':memory:') {
  const c = new Catalog({
    nodes: [
      { id: 'a', name: 'Articles', parent: '' },
      { id: 'a/b', name: 'Blogs', parent: 'a' },
      { id: 'a/b/d', name: 'Databases', parent: 'a/b' }
    ],
    publishers: [[source, 'DB Journal', 'example.org']]
  })
  const db = new Database(':memory:')
  db.run('CREATE TABLE rss_events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,payload TEXT);')
  let now = instant
  const store = new Store(path, c, () => now)
  const add = (p: Post) => db.run('INSERT INTO rss_events(payload) VALUES(?)', [JSON.stringify(p)])
  add(post(1))
  store.ingest(db)
  store.join('a', 1)
  store.save('a', '1', defaults(), db)
  return {
    db,
    c,
    store,
    add,
    advance: (ms: number) => {
      now += ms
    }
  }
}
const api = { post: async () => ({ id: '123' }), patch: async () => ({ id: '123' }) }
test('application link, guild command and setup screens', async () => {
  expect(discordInvite('broken')).toBeUndefined()
  expect(discordInvite('123456789123456789')).toEndWith('client_id=123456789123456789')
  expect(command.toJSON().options?.length).toBe(10)
  const c = await loadCatalog()
  const d = new Draft('u', 'g', 'ch')
  expect(d.valid('other', 'g', 'ch')).toBeFalse()
  expect(modal(d, 'keywords').toJSON().components).toHaveLength(2)
  for (const page of [
    'types',
    'paths',
    'advanced',
    'sources',
    'excludedSources',
    'review',
    'remove'
  ]) {
    d.page = page
    if (page === 'sources' || page === 'excludedSources') change(d, c, 'form-' + page, [''])
    const body = panel(d, c)
    expect(body.components.length).toBeLessThanOrEqual(5)
    expect(JSON.stringify(body)).not.toMatch(/invite button|:toggle/i)
  }
  d.parent = ''
  change(d, c, 'paths', ['articles-research'])
  d.parent = 'articles-research/personal-blogs'
  change(d, c, 'paths', [d.parent + '/databases'])
  expect(d.filters.paths).toEqual([d.parent + '/databases'])
  change(d, c, 'form-sources', [''])
  change(d, c, 'publishers', ['0'])
  change(d, c, 'next', [])
  change(d, c, 'publishers', ['24'])
  expect(d.filters.sources.length).toBe(2)
  expect(welcome().components.length).toBe(2)
  for (const name of Object.keys(icons))
    expect(Bun.file('discord/emojis/' + name + '.gif').size).toBeLessThan(262145)
})
test('filters apply to the full ranking, catalog URLs, and allowed fields', () => {
  const { c, store } = fixture()
  const f = defaults()
  f.paths = ['a/b/d']
  f.include = 'sql, design'
  f.all = true
  f.sources = [source]
  expect(c.accepts(f, post(3))).toBeTrue()
  expect(c.accepts(f, { ...post(3), webOnly: true })).toBeFalse()
  expect(c.accepts(f, post(4, 'Security'))).toBeFalse()
  const resource: Post = {
    ...post(3),
    kind: 'resource',
    url: 'https://csbuddy.dev/resource/example.org',
    source: { ...post(3).source, url: 'https://csbuddy.dev/resources' }
  }
  expect(c.accepts(f, resource)).toBeTrue()
  f.excludedSources = [source]
  expect(c.accepts(f, resource)).toBeFalse()
  f.excludedSources = []
  f.exclude = 'sql'
  expect(c.accepts(f, post(5))).toBeFalse()
  f.exclude = ''
  const s = store.get('1')!
  s.filters = f
  const b = ranking(
    s,
    store,
    Array.from({ length: 25 }, (_, i) => post(i, i < 12 ? 'Other' : 'Databases')),
    '24h',
    '2026-12-13'
  )
  expect(b.items).toHaveLength(5)
  expect(b.items[0].post.title).toBe('SQL indexes 12')
  store.ack(s, b, '42', false)
  expect(store.reported('1', '24h', '2026-12-13')).toBeTrue()
})
test('first poll, cross-server isolation, subscription starts, pause, edits and cleanup', () => {
  const { store, db, add } = fixture()
  add(post(2))
  store.join('b', 1)
  const f = defaults()
  f.paths = ['a/b/d']
  store.save('b', '2', f, db)
  add(post(3, 'Web'))
  add(post(4))
  store.ingest(db)
  expect(store.pending('1')).toBe(3)
  expect(store.pending('2')).toBe(1)
  const rev = store.get('1')!.revision
  expect(store.save('a', '1', f, db, rev)).toBeTrue()
  expect(store.save('a', '1', defaults(), db, rev)).toBeFalse()
  expect(store.pending('1')).toBe(2)
  store.save('a', '1', f, db, store.get('1')!.revision, true)
  add(post(5))
  store.ingest(db)
  store.save('a', '1', f, db, store.get('1')!.revision, false)
  expect(store.pending('1')).toBe(0)
  expect(store.pending('2')).toBe(2)
  store.leave('b')
  expect(store.pending('2')).toBe(0)
  expect(store.get('1')).toBeTruthy()
})
test('only the operator controls invite buttons, including for legacy opt-outs', () => {
  const { store, db, add } = fixture()
  const install = discordInvite('123456789123456789')!
  store.db.run('UPDATE subscription_filters SET filters=?', [
    JSON.stringify({ ...defaults(), include: 'SQL', invite: false })
  ])
  store.db.run('UPDATE subscriptions SET count=9')
  add(post(2))
  store.ingest(db)
  const s = store.get('1')!
  expect(s.filters).not.toHaveProperty('invite')
  expect(s.filters.include).toBe('SQL')
  const batch = store.next(s, db)!
  const tenth = render(s, batch, install, 10)
  expect(tenth.body.components.at(-1)?.components[0]).toMatchObject({ url: install })
  expect(render(s, batch, install, 3).show).toBeFalse()
  expect(render(s, batch, install, 0).show).toBeFalse()
  store.ack(s, batch, '42', tenth.show)
  add(post(3))
  store.ingest(db)
  const current = store.get('1')!
  const edit = store.next(current, db)!
  expect(edit.edit?.invite).toBeTrue()
  expect(render(current, edit, install, 0).show).toBeFalse()
})
test('same-publisher groups survive restart, edits preserve tenth button and split at limits', async () => {
  const tmp = mkdtempSync(tmpdir() + '/discord-test-')
  try {
    const path = tmp + '/queue'
    const { store, db, add, c } = fixture(path)
    const install = discordInvite('123456789123456789')
    store.db.run('UPDATE subscriptions SET count=9')
    add(post(2))
    add({ ...post(3), source: { ...post(3).source, url: 'https://other.test/' } })
    add(post(4))
    store.ingest(db)
    const s = store.get('1')!
    const result = render(s, store.next(s, db)!, install, 10)
    expect(result.batch.items).toHaveLength(2)
    expect(result.show).toBeTrue()
    expect(result.body.embeds[0].title).toContain('4')
    store.ack(s, result.batch, 'another', true)
    store.db.close()
    const other = new Store(path, c, () => instant)
    const current = other.get('1')!
    expect(current.count).toBe(10)
    expect(render(current, other.next(current, db)!, install, 10).show).toBeFalse()
    other.drop('1', 3)
    for (let i = 5; i <= 16; i++) add(post(i))
    other.ingest(db)
    const edit = render(current, other.next(current, db)!, install, 10)
    expect(edit.show).toBeTrue()
    expect(edit.body.embeds).toHaveLength(10)
    other.ack(current, edit.batch, 'another', true)
    expect(other.get('1')!.count).toBe(10)
    await deliver(other, other.get('1')!, db, api)
    expect(other.pending('1')).toBe(0)
    expect(other.get('1')!.count).toBe(11)
    other.db.close()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
test('failed edits, permission errors, deletion, expiry and grouping never cross channels', async () => {
  const { store, db, add, advance } = fixture()
  const sub = () => store.get('1')!
  add(post(2))
  store.ingest(db)
  await deliver(store, sub(), db, api)
  add(post(3))
  store.ingest(db)
  await deliver(store, sub(), db, {
    ...api,
    patch: async () => {
      throw { status: 404, code: 10008 }
    }
  })
  expect(store.pending('1')).toBe(1)
  expect(store.next(sub(), db)?.edit).toBeUndefined()
  advance(5000)
  await deliver(store, sub(), db, {
    ...api,
    post: async () => {
      throw { status: 403 }
    }
  })
  expect(sub().error).toBe(403)
  expect(sub().count).toBe(1)
  db.run('DELETE FROM rss_events WHERE sequence=3')
  advance(301000)
  await deliver(store, sub(), db, api)
  expect(store.pending('1')).toBe(0)
  add(post(4))
  store.ingest(db)
  advance(86400000)
  store.purge()
  expect(store.pending('1')).toBe(0)
})
test('fake Gateway welcome only on join, permissions guard controls', async () => {
  const { store } = fixture()
  let sent = 0
  const channel = {
    id: '42',
    type: ChannelType.GuildText,
    guild: { members: { me: { permissionsIn: () => ({ has: () => true }) } } }
  }
  const guild = {
    id: 'g',
    joinedTimestamp: 1,
    available: true,
    systemChannel: channel,
    client: {
      rest: {
        post: async () => {
          sent++
        }
      }
    }
  } as unknown as Guild
  await joined(guild, store, true)
  await joined(guild, store, true)
  await joined({ ...guild, id: 'existing' } as Guild, store, false)
  expect(sent).toBe(1)
  const mock = {
    inCachedGuild: () => true,
    isChatInputCommand: () => true,
    commandName: 'csbuddy',
    options: { getSubcommand: () => 'unsubscribe' },
    guildId: 'a',
    channelId: '1',
    user: { id: 'test' },
    memberPermissions: { has: () => false },
    reply: (body: { embeds: { description: string }[] }) =>
      expect(body.embeds[0].description).toContain('Manage Channels')
  }
  await interact(mock as unknown as Interaction, store, new Set())
  expect(store.get('1')).toBeTruthy()
})

test('offline interaction flow creates one filtered subscription and refuses stale saves', async () => {
  const { store, db, add } = fixture()
  const components: string[] = []
  const replies: string[] = []
  const receive = (body: {
    embeds: { description: string }[]
    components?: { toJSON: () => { components: { custom_id: string }[] } }[]
  }) => {
    replies.push(body.embeds[0].description)
    for (const r of body.components ?? [])
      for (const b of r.toJSON().components) components.push(b.custom_id)
  }
  const invoke = async (action: string, values?: string[], owner = 'owner') => {
    const customId = components.findLast((id) => id.endsWith(':' + action))
    const i = {
      inCachedGuild: () => true,
      isChatInputCommand: () => action === 'subscribe',
      isButton: () => !values,
      isStringSelectMenu: () => !!values,
      isModalSubmit: () => false,
      values,
      customId,
      commandName: 'csbuddy',
      options: { getSubcommand: () => action },
      guildId: 'a',
      channelId: '8',
      channel: { type: ChannelType.GuildText },
      user: { id: owner },
      memberPermissions: { has: () => true },
      appPermissions: { has: () => true },
      reply: receive,
      update: receive,
      deferUpdate: async () => {},
      editReply: receive
    }
    await interact(i as unknown as Interaction, store, new Set(), () => db)
  }
  await invoke('subscribe')
  await invoke('types', ['article'])
  await invoke('go-paths')
  await invoke('drill', ['a'])
  await invoke('drill', ['a/b'])
  await invoke('paths', ['a/b/d'])
  await invoke('go-advanced')
  await invoke('go-review')
  await invoke('save', undefined, 'other')
  expect(store.get('8')).toBeNull()
  await invoke('save')
  expect(store.get('8')!.filters.paths).toEqual(['a/b/d'])
  expect(store.get('8')!.filters.types).toEqual(['article'])
  await invoke('save')
  expect(replies.at(-1)).toContain('expired')
  add(post(8, 'Other'))
  add(post(9))
  store.ingest(db)
  expect(store.pending('8')).toBe(1)
})
test('resource counts, 429 retry, no pings, simultaneous deliveries and expiry', async () => {
  const { store, db, add, advance } = fixture()
  const f = defaults()
  f.paths = ['a/b/d']
  store.save('a', '2', f, db)
  const a = () => store.get('1')!,
    b = () => store.get('2')!
  add({ ...post(2), kind: 'resource', title: '@everyone' })
  add({ ...post(3, 'Other'), kind: 'resource' })
  store.ingest(db)
  const first = render(a(), store.next(a(), db)!)
  expect(first.body.embeds[0].title).toContain('2 new resources')
  expect(store.pending('2')).toBe(1)
  await deliver(store, a(), db, {
    ...api,
    post: async () => {
      throw { status: 429, retryAfter: 7500 }
    }
  })
  expect(a().retry).toBe(instant + 7500)
  await deliver(store, b(), db, {
    ...api,
    post: async (_route, options) => {
      expect(options?.body).toMatchObject({ allowed_mentions: { parse: [] }, enforce_nonce: true })
      return { id: '456' }
    }
  })
  expect(store.pending('1')).toBe(2)
  expect(store.pending('2')).toBe(0)
  advance(7600)
  await deliver(store, a(), db, api)
  expect(store.pending('1')).toBe(0)
})
