import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import type { Post } from '../../shared/rss/posts'
import { config } from '../config'
import { delivery } from '../main'
import { sample } from '../message'
import { webOrigin } from '../../shared/rss/links'
import { publisher } from '../publisher'
import { store } from '../store'

const settings = config({ TELEGRAM_BOT_TOKEN: '1:fake' })!
function fixture(path = ':memory:') {
  let now = Date.parse(sample.published!)
  const open = () => store(path, settings.channel, () => now)
  let queue = open()
  const source = new Database(':memory:')
  source.run(
    'CREATE TABLE rss_events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT,payload TEXT)'
  )
  queue.ingest(source)
  let n = 0
  const add = (channel = 'a', patch: Partial<Post> = {}) => {
    const url = 'https://example.org/' + ++n
    const post = {
      ...sample,
      articleId: 'test-' + n,
      title: 'Title ' + n,
      url,
      source: { ...sample.source, url: 'https://example.org/' + channel },
      ...patch
    }
    source.run('INSERT INTO rss_events(url,payload) VALUES(?,?)', [url, JSON.stringify(post)])
  }
  let id = 40
  const calls: {
    method: string
    body: { message_id?: number; chat_id: number; rich_message?: { blocks: unknown[] } }
  }[] = []
  const errors: (number | string)[] = []
  const api = publisher(settings, (async (url: string, init: RequestInit) => {
    const method = String(url).split('/').at(-1)!
    const body = JSON.parse(String(init.body))
    const checks: Record<string, object> = {
      getMe: { id: 1 },
      getChat: { id: -12, type: 'channel' },
      getChatMember: { status: 'administrator', can_post_messages: true }
    }
    if (checks[method]) return Response.json({ ok: true, result: checks[method] })
    calls.push({ method, body })
    const error = errors.shift()
    if (error === 'timeout') throw Error('lost response')
    if (error)
      return Response.json({
        ok: false,
        error_code: typeof error === 'number' ? error : 400,
        description: String(error),
        parameters: { retry_after: error === 429 ? 60 : 0 }
      })
    return Response.json({ ok: true, result: { message_id: body.message_id ?? ++id } })
  }) as unknown as typeof fetch)
  let deliver = delivery(settings, queue, api)
  return {
    add,
    calls,
    errors,
    get queue() {
      return queue
    },
    restart() {
      queue.db.close()
      queue = open()
      deliver = delivery(settings, queue, api)
    },
    advance(ms: number) {
      now += ms
    },
    async step() {
      queue.ingest(source)
      queue.delay(0)
      await deliver()
    },
    deliver: () => deliver(),
    close() {
      queue.db.close()
      source.close()
    }
  }
}

test('a bulk import produces one count across intake pages and preserves unrelated posts', async () => {
  const f = fixture()
  try {
    for (let i = 0; i < 2000; i++) {
      f.add('a', {
        kind: 'resource',
        published: i === 700 ? '2026-12-13T02:00:00Z' : sample.published
      })
      if (i === 500) f.add('b')
    }
    await f.step()
    expect(f.calls).toHaveLength(1)
    expect(f.calls[0]).toMatchObject({
      method: 'sendMessage',
      body: {
        text: '2,000 new resources added to CSBuddy.\n\n#CSBuddy · #NewResource\n📅 13 Dec 2026',
        disable_notification: settings.silent,
        link_preview_options: { is_disabled: true },
        reply_markup: {
          inline_keyboard: [
            [
              { text: 'All resources', url: webOrigin + '/resources' },
              { text: 'RSS Feed', url: webOrigin + '/rss' }
            ]
          ]
        }
      }
    })
    expect(f.queue.pending(5)).toHaveLength(1)
    await f.step()
    expect(f.calls).toHaveLength(2)
    expect(f.queue.next()).toBeNull()
  } finally {
    f.close()
  }
})

test('durable stack edits gather matching articles across other publishers and resources', async () => {
  const root = mkdtempSync(tmpdir() + '/telegram-stack-')
  const f = fixture(root + '/db')
  try {
    f.add()
    await f.step()
    f.restart()
    for (let i = 0; i < 8; i++) f.add()
    f.add('b')
    f.add('b')
    f.add()
    f.add('a', { kind: 'resource' })
    f.add()
    await f.step()
    expect(f.calls[1]).toMatchObject({
      method: 'editMessageText',
      body: { chat_id: -12, message_id: 41 }
    })
    const blocks = f.calls[1].body.rich_message!.blocks
    expect(blocks).toHaveLength(13)
    expect(blocks[0]).toMatchObject({ text: 'CSBuddy · 11 articles' })
    expect(blocks[1]).toMatchObject({ type: 'details', is_open: true, summary: 'Title 14' })
    expect(blocks[11]).toMatchObject({ summary: 'Title 1' })
    expect(JSON.stringify(blocks)).toContain('/go/test-1?via=telegram')
    expect(JSON.stringify(blocks)).toContain('/rss/post/test-9?')
    expect(f.queue.active()?.stack.articles.length).toBe(11)
    expect(f.queue.pending(10).map((row) => row.id)).toEqual([10, 11, 13])
    await f.step()
    await f.step()
    expect(f.calls.map((c) => c.method)).toEqual([
      'sendMessage',
      'editMessageText',
      'sendRichMessage',
      'sendMessage'
    ])
    expect(
      f.queue.db
        .query(
          'SELECT message,count(*) FROM queue WHERE failed=0 AND payload IS NULL GROUP BY message ORDER BY message'
        )
        .values()
    ).toEqual([
      [41, 11],
      [42, 2],
      [43, 1]
    ])
    expect(f.queue.next()).toBeNull()
  } finally {
    f.close()
    rmSync(root, { recursive: true, force: true })
  }
})

test('a rich stack grows through retries without dropping articles or replaying a send', async () => {
  const f = fixture()
  f.add()
  f.add()
  await f.step()
  f.add()
  f.errors.push(429, 'timeout', 'Bad Request: message is not modified')
  const start = Date.now()
  await f.step()
  expect(f.queue.progress().resume).toBeGreaterThanOrEqual(start + 60000)
  await f.deliver()
  expect(f.calls).toHaveLength(2)
  expect(f.queue.active()?.stack.articles).toHaveLength(2)
  await f.step()
  expect(f.queue.next()).not.toBeNull()
  await f.step()
  expect(
    f.calls.slice(1).every((c) => c.method === 'editMessageText' && c.body.message_id === 41)
  ).toBeTrue()
  expect(f.queue.active()?.stack.articles).toHaveLength(3)
  expect(f.queue.next()).toBeNull()
  f.close()
})

test('deleted edit targets and rejected rich sends fall back without replaying old items', async () => {
  const f = fixture()
  f.add()
  f.add()
  await f.step()
  f.add()
  f.add()
  f.add()
  f.errors.push('Bad Request: message to edit not found', 400)
  await f.step()
  expect(f.queue.active()).toBeUndefined()
  await f.step()
  expect(f.queue.pending(10)).toHaveLength(3)
  await f.step()
  await f.step()
  expect(f.calls.map((c) => c.method)).toEqual([
    'sendRichMessage',
    'editMessageText',
    'sendRichMessage',
    'sendMessage',
    'sendRichMessage'
  ])
  expect(JSON.stringify(f.calls[2])).not.toContain('Title 1')
  expect(f.queue.next()).toBeNull()
  expect(f.queue.db.query('SELECT message FROM queue ORDER BY id').values()).toEqual([
    [41],
    [41],
    [42],
    [43],
    [43]
  ])
  f.close()
})

test('earliest expiry and an intervening announcement close the editable tail', async () => {
  const f = fixture()
  f.add('a', { expiresAt: Date.parse(sample.published!) + 1000 })
  f.add()
  await f.step()
  f.advance(1001)
  f.add()
  await f.step()
  f.queue.closeStack()
  f.add()
  await f.step()
  expect(f.calls.map((c) => c.method)).toEqual(['sendRichMessage', 'sendMessage', 'sendMessage'])
  expect(f.queue.db.query('SELECT count(*) FROM queue').values()).toEqual([[3]])
  f.close()
})

test('split exactly at the 500 block budget and keep the overflow editable', async () => {
  const f = fixture()
  for (let i = 0; i < 165; i++) f.add()
  await f.step()
  for (let i = 0; i < 3; i++) f.add()
  await f.step()
  expect(f.queue.active()?.stack.articles).toHaveLength(166)
  expect(f.queue.pending(10)).toHaveLength(2)
  await f.step()
  expect(f.queue.active()?.stack.articles).toHaveLength(2)
  f.add()
  await f.step()
  expect(f.calls.map((c) => [c.method, c.body.message_id])).toEqual([
    ['sendRichMessage', undefined],
    ['editMessageText', 41],
    ['sendRichMessage', undefined],
    ['editMessageText', 42]
  ])
  f.close()
})

test('Unicode, nested text and links count towards 32768 characters, titles are never parsed as markup', async () => {
  const f = fixture()
  const patch = { title: '<b>&' + '😀'.repeat(496), summary: '🐢'.repeat(300) }
  for (let i = 0; i < 50; i++) f.add('a', patch)
  await f.step()
  const blocks = f.calls[0].body.rich_message!.blocks
  function chars(v: unknown): number {
    if (typeof v === 'string') return Array.from(v).length
    if (Array.isArray(v)) return v.reduce((n, e) => n + chars(e), 0)
    if (!v || typeof v !== 'object') return 0
    return Object.entries(v).reduce(
      (n, [k, e]) => n + (['text', 'summary', 'blocks'].includes(k) ? chars(e) : 0),
      0
    )
  }
  expect(blocks[1]).toMatchObject({ summary: patch.title })
  expect(chars(blocks)).toBeLessThanOrEqual(32768)
  expect(chars(blocks) + chars(blocks[1])).toBeGreaterThan(32768)
  expect(f.queue.pending(50).length + blocks.length - 2).toBe(50)
  await f.step()
  expect(f.queue.next()).toBeNull()
  expect(f.calls.map((c) => c.method)).toEqual(['sendRichMessage', 'sendRichMessage'])
  f.close()
})

test('a forbidden edit pauses and rechecks access before posting the new article separately', async () => {
  const f = fixture()
  f.add()
  await f.step()
  f.add()
  f.errors.push(403)
  const start = Date.now()
  await f.step()
  expect(f.queue.progress().resume).toBeGreaterThanOrEqual(start + 300000)
  expect(f.queue.active()).toBeUndefined()
  expect(f.queue.pending(10)).toHaveLength(1)
  await f.step()
  expect(f.calls.map((c) => c.method)).toEqual(['sendMessage', 'editMessageText', 'sendMessage'])
  expect(f.queue.next()).toBeNull()
  f.close()
})

test('short entries without summaries can fill all remaining block slots', async () => {
  const f = fixture()
  for (let i = 0; i < 250; i++) f.add('a', { summary: '' })
  await f.step()
  expect(f.queue.active()?.stack.articles).toHaveLength(249)
  expect(f.queue.pending(10)).toHaveLength(1)
  await f.step()
  expect(f.calls.map((c) => c.method)).toEqual(['sendRichMessage', 'sendMessage'])
  expect(f.queue.next()).toBeNull()
  f.close()
})

test('publisher lookup crosses intake pages and retries only pending rows after restart', async () => {
  const root = mkdtempSync(tmpdir() + '/telegram-publisher-')
  const f = fixture(root + '/db')
  try {
    f.add('a')
    for (let i = 0; i < 500; i++) f.add('b')
    f.add('a')
    f.errors.push(429)
    await f.step()
    expect(f.queue.pending(510)).toHaveLength(502)
    f.restart()
    await f.step()
    expect(f.calls[1].method).toBe('sendRichMessage')
    expect(f.calls[1].body.rich_message?.blocks.slice(1, -1)).toMatchObject([
      { summary: 'Title 502', is_open: true },
      { summary: 'Title 1' }
    ])
    expect(f.queue.pending(510).map((row) => row.id)).toEqual(
      Array.from({ length: 500 }, (_, i) => i + 2)
    )
    f.restart()
    await f.step()
    expect(f.queue.active()?.stack.source).toBe('https://example.org/b')
    expect(f.queue.db.query('SELECT id FROM queue WHERE message=41 ORDER BY id').values()).toEqual([
      [1],
      [502]
    ])
  } finally {
    f.close()
    rmSync(root, { recursive: true, force: true })
  }
})
