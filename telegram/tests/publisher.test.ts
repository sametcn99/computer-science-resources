import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { channelName } from '../../shared/telegram-channel'
import { config } from '../config'
import { delivery } from '../main'
import { message, sample } from '../message'
import { publisher, TelegramError } from '../publisher'
import { store } from '../store'

const settings = config({ TELEGRAM_BOT_TOKEN: '1:fake' })!
function fixture() {
  const source = new Database(':memory:')
  source.run(
    'CREATE TABLE rss_events(sequence INTEGER PRIMARY KEY AUTOINCREMENT,url TEXT,payload TEXT)'
  )
  const add = (
    url: string,
    payload = JSON.stringify({ ...sample, url, source: { ...sample.source, url } })
  ) => source.run('INSERT INTO rss_events(url,payload) VALUES(?,?)', [url, payload])
  add('https://example.org/archive')
  const queue = store(':memory:', settings.channel, () => Date.parse(sample.published!))
  queue.ingest(source)
  return { source, add, queue }
}

test('disabled, official channel and safe public handles', () => {
  expect(config({})).toBeUndefined()
  expect(config({ TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHANNEL: '@CSBuddy_feed' })).toBeUndefined()
  expect(settings.channel).toBe('@CSBuddy_feed')
  expect(channelName(settings.channel)).toBe('CSBuddy_feed')
  expect(channelName('@bad/path')).toBeUndefined()
  expect(config({ TELEGRAM_CHANNEL: '@custom' })).toBeUndefined()
  expect(config({ TELEGRAM_BOT_TOKEN: '   ' })).toBeUndefined()
  expect(config({ TELEGRAM_BOT_TOKEN: 'invalid' })).toBeUndefined()
  expect(() => config({ TELEGRAM_BOT_TOKEN: '1:x', TELEGRAM_CHANNEL: '@bad/path' })).toThrow()
})

test('Unicode clipping, entity offsets, optional summary and original link', () => {
  const body = message({ ...sample, title: '😀'.repeat(3000), summary: '🍎'.repeat(500) }, settings)
  expect(body.text.length).toBeLessThan(4096)
  expect(body.text.isWellFormed()).toBeTrue()
  const parts = body.entities.map((e) => [e.type, body.text.slice(e.offset, e.offset + e.length)])
  expect(parts).toEqual([
    ['bold', '😀'.repeat(499) + '…'],
    ['text_link', '😀'.repeat(499) + '…'],
    ['blockquote', '🍎'.repeat(299) + '…']
  ])
  expect(body.reply_markup.inline_keyboard[0][0]).toMatchObject({ url: sample.url })
  expect(body.disable_notification).toBeTrue()
  expect(body.link_preview_options.is_disabled).toBeTrue()
  expect(body.text.endsWith('#CSBuddy · #ComputerScience\n📅 12 Dec 2026')).toBeTrue()
  for (const published of [null, 'bad date']) {
    const short = message(
      {
        ...sample,
        published,
        summary: '  ',
        source: { ...sample.source, topic: 'Personal Blogs' }
      },
      settings
    )
    expect(short.text).toBe(sample.title + '\n\n#CSBuddy · #PersonalBlogs')
    expect(short.entities.some((e) => e.type === 'blockquote')).toBeFalse()
    expect(short.reply_markup?.inline_keyboard[0][1]).toEqual({
      text: 'More blogs',
      url: 'https://csbuddy.dev/rss?topic=Personal+Blogs'
    })
  }
  expect(() => message({ ...sample, url: 'javascript:void(0)' }, settings)).toThrow()
})

test('publisher and topic are separate searchable hashtags', () => {
  for (const [name, expected] of [
    ['Example Dev Blog', '#ExampleDevBlog'],
    ['Çağrı’nın Blogu 🚀', '#ÇağrınınBlogu'],
    ['123', '#Source123'],
    ['🔥', '#exampleorg']
  ]) {
    const source = { name, topic: 'Personal Blogs', url: 'https://example.org/blog' }
    const body = message({ ...sample, source }, settings)
    expect(body.text).toContain('\n\n' + expected + ' · #PersonalBlogs\n📅')
    expect(
      body.entities.every((e) => e.offset + e.length <= body.text.indexOf(expected))
    ).toBeTrue()
  }
  const source = { ...sample.source, name: 'Hacker News', topic: 'Hacker News' }
  expect(message({ ...sample, source }, settings).text).toContain('\n\n#HackerNews\n📅')
})

test('skip archive, deliver in order, survive restarts and deduplicate by URL', async () => {
  const dir = mkdtempSync(tmpdir() + '/telegram-')
  const { source, add } = fixture()
  const open = () => store(dir + '/db', settings.channel, () => Date.parse(sample.published!))
  try {
    let queue = open()
    queue.ingest(source)
    expect(queue.next()).toBeNull()
    add('https://example.org/1')
    add('https://example.org/2')
    queue.ingest(source)
    queue.db.close()
    queue = open()
    const sent: string[] = []
    const deliver = delivery(settings, queue, {
      publishStack: async () => {
        throw Error('Unexpected stack')
      },
      check: async () => -12,
      send: async (_, body) => {
        sent.push(body.entities.find((entity) => entity.type === 'text_link')!.url)
        return sent.length
      }
    })
    await deliver()
    await deliver()
    expect(sent).toEqual(['https://example.org/1'])
    queue.delay(0)
    await deliver()
    expect(sent).toEqual(['https://example.org/1', 'https://example.org/2'])
    queue.db.close()
    queue = open()
    add('https://example.org/1')
    queue.ingest(source)
    expect(queue.next()).toBeNull()
    expect(queue.bind(-13)).toBeFalse()
    expect(queue.db.query('SELECT message FROM queue ORDER BY id').all()).toEqual([
      { message: 1 },
      { message: 2 }
    ])
    queue.db.close()
  } finally {
    rmSync(dir, { recursive: true })
  }
})

test('quarantine malformed events, persist rate limits, pause on missing access and recover', async () => {
  const { source, add, queue } = fixture()
  add('bad', '{')
  add(sample.url)
  queue.ingest(source)
  let code = 429
  const deliver = delivery(settings, queue, {
    publishStack: async () => {
      throw Error('Unexpected stack')
    },
    check: async () => -123,
    send: async () => {
      if (code) throw new TelegramError(code, 60)
      return 42
    }
  })
  await deliver()
  const id = queue.next()!.id
  for (const failure of [429, 503, 403]) {
    code = failure
    queue.delay(0)
    const start = Date.now()
    await deliver()
    expect(queue.progress().resume).toBeGreaterThanOrEqual(start + 60000)
    expect(queue.next()!.id).toBe(id)
  }
  code = 0
  queue.delay(0)
  await deliver()
  expect(queue.next()).toBeNull()
})

test('rejected credentials disable delivery without dropping or delaying the queue', async () => {
  for (const code of [401, 404]) {
    for (const rejectedAt of ['check', 'send']) {
      const { source, add, queue } = fixture()
      add(sample.url)
      queue.ingest(source)
      const pending = queue.next()
      const deliver = delivery(settings, queue, {
        publishStack: async () => {
          throw Error('Unexpected stack')
        },
        check: async () => {
          if (rejectedAt === 'check') throw new TelegramError(code)
          return -123
        },
        send: async () => {
          throw new TelegramError(code)
        }
      })
      expect(await deliver()).toBe('disabled')
      expect(queue.next()).toEqual(pending)
      expect(queue.progress().resume).toBe(0)
      queue.db.close()
      source.close()
    }
  }
})

test('API errors redact credentials and honor retry_after', async () => {
  const api = publisher(settings, (async () => {
    throw Error(settings.token)
  }) as unknown as typeof fetch)
  await expect(api.check()).rejects.toThrow('Telegram request failed, delivery may be ambiguous')
  const limited = publisher(settings, (async () =>
    Response.json(
      { ok: false, error_code: 429, parameters: { retry_after: 123 } },
      { status: 429 }
    )) as unknown as typeof fetch)
  await expect(limited.check()).rejects.toMatchObject({ code: 429, retryAfter: 123 })
})

test('grammY verifies the channel and posts one formatted message to its numeric ID', async () => {
  const requests: { method: string; body: unknown; redirect?: string }[] = []
  const results: Record<string, object> = {
    getMe: { id: 7 },
    getChat: { id: -123, type: 'channel' },
    getChatMember: { status: 'administrator', can_post_messages: true },
    sendMessage: { message_id: 99 }
  }
  const api = publisher(settings, (async (url: string, init: RequestInit) => {
    const method = String(url).split('/').at(-1)!
    requests.push({ method, body: JSON.parse(String(init.body)), redirect: init.redirect })
    return Response.json({ ok: true, result: results[method] })
  }) as unknown as typeof fetch)
  const chat = await api.check()
  const post = message(sample, settings)
  expect(await api.send(chat, post)).toBe(99)
  expect(requests.map((r) => r.method)).toEqual([
    'getMe',
    'getChat',
    'getChatMember',
    'sendMessage'
  ])
  expect(requests.every((r) => r.redirect === 'error')).toBeTrue()
  expect(requests[1].body).toEqual({ chat_id: settings.channel })
  expect(requests[2].body).toEqual({ chat_id: -123, user_id: 7 })
  expect(requests[3].body).toEqual({ chat_id: -123, ...JSON.parse(JSON.stringify(post)) })
  results.getChatMember = { status: 'member' }
  await expect(api.check()).rejects.toMatchObject({ code: 403 })
})

test('grammY rejects an invalid bot without logging the token or retrying', async () => {
  let requests = 0
  const api = publisher(settings, (async () => {
    requests++
    return Response.json(
      { ok: false, error_code: 401, description: settings.token },
      { status: 401 }
    )
  }) as unknown as typeof fetch)
  await expect(api.check()).rejects.toMatchObject({ code: 401, message: 'Telegram API error 401' })
  expect(requests).toBe(1)
})
