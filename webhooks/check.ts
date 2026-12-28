import { encodeRecipe, decodeRecipe, backupSchema } from '../shared/connection-transfer'
import { health } from '../shared/delivery-status'
import { liveFixture } from './check-live'
import { defaults, layouts, formatFor, notificationHeaders, preset } from '../shared/payloads'
import { telegramDefaults, validThread } from '../shared/telegram'
import { destination, emptySetup } from '../shared/destinations'
import { expect } from 'bun:test'
import { Database } from 'bun:sqlite'
import type { Article } from '../shared/connections'
import Ajv2020 from 'ajv/dist/2020'
import { connectionSchemas } from '../web/app/openapi.json/connections'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createHmac } from 'node:crypto'
import { SaxesParser } from 'saxes'
import {
  initial,
  matches,
  render,
  sample,
  templates,
  templateFor,
  type Provider
} from '../shared/connections'

const root = mkdtempSync(tmpdir() + '/csbuddy-connections-')
Bun.env.CSBUDDY_STORAGE = root
Bun.env.CSBUDDY_OUTBOUND_DB = root + '/outbound.sqlite'
delete Bun.env.CONFIG_KEY_FILE
Bun.env.CSBUDDY_EPHEMERAL = '1'
Bun.env.WEBHOOK_STORAGE = root + '/connections'
Bun.env.CSBUDDY_DEMO = '1'
const { metrics } = await import('./metrics')
const { fixture } = await import('../worker/tests/rss-fixture')
const { publish } = await import('../worker/rss/store')
const { db, box, activate, encrypt, tick, due, day, cleanup, queue, ingest } = await import(
  './store'
)
const { handle } = await import('./main')
const { schema, demo, send, challenge, validate } = await import('./config')
const now = Date.now()
const rss = await fixture(root, now)
const c = { ...initial, name: 'test', url: demo, include: 'SQLite', exclude: 'hiring' }
const original = globalThis.fetch
try {
  expect(matches(c, sample)).toBeTrue()
  expect(matches(c, { ...sample, title: 'SQLite hiring' })).toBeFalse()
  expect(
    JSON.parse(
      render(
        { ...c, template: '{"title":"{{title}}"}' },
        [{ ...sample, title: '"quoted"' }],
        'id',
        'test',
        'now'
      )
    ).title
  ).toBe('"quoted"')
  const morning = Date.UTC(2026, 11, 12, 9)
  expect(due({ ...c, schedule: 'Daily' }, morning - 60000, morning)).toBeTrue()
  expect(due({ ...c, schedule: 'Daily' }, morning + 1000, morning + 60000)).toBeFalse()
  expect(
    due({ ...c, quietStart: '23:00', quietEnd: '10:00' }, morning - 60000, morning)
  ).toBeFalse()
  await expect(send({ ...c, url: 'https://127.0.0.1' }, 'test', 'blocked')).rejects.toThrow()
  const attempts: string[] = []
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      expect(String(input)).toBe(demo)
      attempts.push(JSON.parse(String(options?.body)).deliveryId)
      return new Response(null, { status: attempts.length === 1 ? 503 : 204 })
    },
    { preconnect: original.preconnect }
  )
  db.run("INSERT INTO connections(id,config,status) VALUES('demo',?,'pending')", [
    encrypt('demo', c)
  ])
  activate('demo', c)
  await tick()
  expect(attempts).toHaveLength(0)
  const post = { ...sample, published: new Date(now).toISOString() }
  rss.run('UPDATE feeds SET posts=? WHERE url=?', [
    JSON.stringify([post, { ...post, url: post.url + '2', title: 'SQLite hiring' }]),
    'https://example.org/feed/0'
  ])
  publish(rss)
  await tick()
  expect(attempts).toHaveLength(1)
  expect(db.query('SELECT status,code FROM deliveries').get()).toEqual({
    status: 'pending',
    code: 503
  })
  db.run('UPDATE deliveries SET due=0')
  await tick()
  expect(attempts[1]).toBe(attempts[0])
  expect(metrics(db).total).toMatchObject({ attempts: 2, errors: 1, retries: 1, successRate: 0.5 })
  expect(metrics(db).providers[0]).toMatchObject({ provider: 'Custom', errorRate: 0.5 })
  rss.run('UPDATE feeds SET posts=? WHERE url=?', [
    JSON.stringify([{ ...post, title: 'Updated SQLite' }]),
    'https://example.org/feed/0'
  ])
  publish(rss)
  await tick()
  expect(attempts).toHaveLength(2)
  expect(db.query('SELECT status,code FROM deliveries').get()).toEqual({
    status: 'success',
    code: 204
  })
  const state = (id: string) =>
    db
      .query<{ status: string; delete_at: number | null; failures: number }, [string]>(
        'SELECT status,delete_at,failures FROM connections WHERE id=?'
      )
      .get(id)
  expect(state('demo')?.delete_at).toBeNull()
  let code = ''
  let stop = ''
  let result = 204
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      expect(String(input)).toBe(demo)
      const headers = new Headers(options?.headers)
      const data = JSON.parse(String(options?.body))
      if (data.challenge) code = data.challenge
      else stop = headers.get('X-CSBuddy-Unsubscribe') ?? stop
      return new Response(null, { status: result })
    },
    { preconnect: original.preconnect }
  )
  const postRequest = (path: string, body: unknown = {}, token = '') =>
    handle(
      new Request('http://localhost/' + path, {
        method: 'POST',
        headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + token },
        body: JSON.stringify(body)
      })
    )
  async function create() {
    const response = await postRequest('', c)
    expect(response.ok).toBeTrue()
    const { id, token } = await response.json()
    return {
      id,
      token,
      manage: (action: string) => postRequest(id + '/' + action, { code }, token)
    }
  }
  const { feedToken, readFeed } = await import('./feeds')
  const feedOnly = { ...c, name: 'RSS & <News>', feedOnly: true, url: '' }
  const personal = await (await postRequest('', feedOnly)).json()
  const ajv = new Ajv2020({ strict: false, validateFormats: false })
  function contract(name: keyof typeof connectionSchemas, value: unknown) {
    const validate = ajv.compile({
      components: { schemas: connectionSchemas },
      $ref: '#/components/schemas/' + name
    })
    expect(validate(value), name + ' ' + ajv.errorsText(validate.errors)).toBeTrue()
  }
  contract('ConnectionCreate', feedOnly)
  contract('ConnectionCreate', c)
  contract('ConnectionCredentials', personal)
  const details = await handle(
    new Request('http://localhost/' + personal.id, {
      headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + personal.token }
    })
  )
  contract('ConnectionDetails', await details.json())
  const readKey = feedToken(personal.id)!
  expect(readKey).not.toBe(personal.token)
  expect((await postRequest(personal.id + '/pause', {}, readKey)).status).toBe(404)
  expect(readFeed(personal.token + '.xml', null).status).toBe(404)
  for (const extension of ['xml', 'atom']) {
    const feed = readFeed(readKey + '.' + extension, null)
    expect(feed.status).toBe(200)
    const body = await feed.text()
    new SaxesParser().write(body).close()
    expect(body).toContain('RSS &amp; &lt;News&gt;')
    expect(body).not.toContain(personal.token)
    expect(body).not.toContain('SQLite hiring')
    expect(readFeed(readKey + '.' + extension, feed.headers.get('etag')).status).toBe(304)
  }
  const json = await readFeed(readKey + '.json', null).json()
  contract('PersonalFeed', json)
  expect(json.items).toHaveLength(1)
  expect(json.items[0].title).toBe('Updated SQLite')
  const manageFeed = (action: string) => postRequest(personal.id + '/' + action, {}, personal.token)
  await manageFeed('pause')
  expect(readFeed(readKey + '.json', null).status).toBe(503)
  await manageFeed('resume')
  await manageFeed('rotate-feed')
  expect(readFeed(readKey + '.json', null).status).toBe(404)
  expect(readFeed(feedToken(personal.id) + '.json', null).status).toBe(200)
  expect(db.query('SELECT 1 FROM routes WHERE connection=?').get(personal.id)).toBeNull()
  const pending = await create()
  const pendingDeadline = state(pending.id)!.delete_at!
  expect(pendingDeadline).toBeGreaterThanOrEqual(now + day)
  expect(pendingDeadline).toBeLessThanOrEqual(Date.now() + day)
  cleanup(pendingDeadline - 1)
  expect(state(pending.id)?.status).toBe('pending')
  cleanup(pendingDeadline)
  expect(state(pending.id)).toBeNull()
  const failed = await create()
  expect((await failed.manage('verify')).ok).toBeTrue()
  result = 400
  for (let attempt = 1; attempt <= 20; attempt++) {
    queue(failed.id, c, [sample])
    await tick()
    if (attempt < 20) expect(state(failed.id)?.delete_at).toBeNull()
    expect(state(failed.id)?.status).toBe(attempt === 20 ? 'paused' : 'active')
  }
  const failedDeadline = state(failed.id)!.delete_at!
  expect(failedDeadline).toBeGreaterThanOrEqual(now + 30 * day)
  expect(failedDeadline).toBeLessThanOrEqual(Date.now() + 30 * day)
  cleanup(failedDeadline - 1)
  expect(state(failed.id)?.failures).toBe(20)
  cleanup(failedDeadline)
  expect(state(failed.id)).toBeNull()
  result = 204
  const paused = await create()
  await paused.manage('verify')
  await paused.manage('pause')
  const pauseDeadline = state(paused.id)!.delete_at!
  expect(pauseDeadline).toBeGreaterThanOrEqual(now + 90 * day)
  expect(pauseDeadline).toBeLessThanOrEqual(Date.now() + 90 * day)
  cleanup(pauseDeadline - 1)
  expect(state(paused.id)?.status).toBe('paused')
  cleanup(pauseDeadline)
  expect(state(paused.id)).toBeNull()
  expect(state('demo')?.status).toBe('active')

  const recovered = await create()
  await recovered.manage('verify')
  await postRequest('recover', { url: demo })
  expect((await postRequest('recover', { url: demo, code })).ok).toBeFalse()
  expect(
    (await postRequest(recovered.id + '/webhook-recovery', { enabled: true }, recovered.token)).ok
  ).toBeTrue()
  await postRequest('recover', { url: demo })
  const redeem = () => postRequest('recover', { url: demo, code })
  const access = await redeem()
  expect(access.ok).toBeTrue()
  expect((await redeem()).ok).toBeFalse()
  expect((await recovered.manage('pause')).status).toBe(404)
  const { token } = await access.json()
  const path = recovered.id + '/'
  await postRequest(path + 'rotate-feed', {}, token)
  const combinedKey = feedToken(recovered.id)!
  expect(readFeed(combinedKey + '.xml', null).status).toBe(200)
  await postRequest(path + 'disable-feed', {}, token)
  expect(readFeed(combinedKey + '.xml', null).status).toBe(404)
  expect((await postRequest(path + 'test', {}, token)).ok).toBeTrue()
  await tick()
  const stopKey = stop.split('.').at(-1)
  expect(stop).toContain('#unsubscribe=' + recovered.id + '.')
  expect((await postRequest(path + 'rotate', {}, stopKey)).status).toBe(404)
  queue(recovered.id, c, [sample])
  expect((await postRequest(path + 'unsubscribe', { token: stopKey })).ok).toBeTrue()
  expect(state(recovered.id)?.status).toBe('stopped')
  expect((await postRequest(path + 'resume', {}, token)).ok).toBeFalse()
  expect(
    db.query("SELECT 1 FROM deliveries WHERE connection=? AND status='pending'").get(recovered.id)
  ).toBeNull()
  const draft = (await (await postRequest('', { ...c, preview: 'start' })).json()).draftId
  expect(draft).toHaveLength(64)
  const testDraft = { ...c, preview: 'send', draftId: draft, draftCode: code }
  expect((await postRequest('', { ...testDraft, draftCode: 'wrong' })).ok).toBeFalse()
  expect((await postRequest('', { ...testDraft, headers: '{"X-Route":"new"}' })).ok).toBeFalse()
  expect((await postRequest('', testDraft)).ok).toBeTrue()
  expect((await postRequest('', { ...testDraft, method: 'PUT' })).ok).toBeFalse()
  const saved = await (await postRequest('', { ...c, draftId: draft })).json()
  expect(state(saved.id)?.status).toBe('active')
  expect((await postRequest('', testDraft)).ok).toBeFalse()
  const backup = { version: 1, connections: { [saved.id]: saved.token } }
  expect(backupSchema.safeParse(backup).success).toBeTrue()
  expect(
    backupSchema.safeParse({ version: 1, connections: { '../': saved.token } }).success
  ).toBeFalse()
  const telemetry = metrics(db)
  expect(telemetry.databaseBytes).toBeGreaterThan(0)
  expect(JSON.stringify(telemetry)).not.toContain(saved.id)
  expect(JSON.stringify(telemetry)).not.toContain(saved.token)
  expect(JSON.stringify(telemetry)).not.toContain(demo)
  expect(
    health({
      id: saved.id,
      status: 'active',
      host: 'example.org',
      config: c,
      deliveries: [],
      lastCode: 429
    })
  ).toBe('Degraded')
  db.run('DELETE FROM connections WHERE id=?', [saved.id])
  const telegram = {
    ...c,
    provider: 'Telegram' as const,
    url: 'https://api.telegram.org/bot12345:fake_token/sendMessage',
    telegramChatId: '@newsroom',
    template: templateFor('Telegram')
  }
  validate(telegram)
  const forum = {
    ...telegram,
    telegramChatId: '-100123',
    telegram: {
      ...telegramDefaults,
      thread: '123',
      silent: true,
      protect: true,
      previews: true,
      layout: 'Summaries' as const
    }
  }
  validate(forum)
  expect(validThread('0')).toBeFalse()
  expect(validThread('3.14')).toBeFalse()
  expect(JSON.parse(challenge(forum, '654321'))).toMatchObject({
    chat_id: '-100123',
    message_thread_id: 123,
    disable_notification: true,
    protect_content: true
  })
  const headline = '🧪 SQLite <a> & [links]'
  const item = { ...sample, title: headline, summary: '🚀'.repeat(300) }
  const single = JSON.parse(render(forum, [item], 'id', 'rss.test', 'now'))
  expect(single.message_thread_id).toBe(123)
  expect(single.reply_markup.inline_keyboard[0][0].url).toBe(item.url)
  expect(single.link_preview_options.url).toBe(item.url)
  expect(single.text).toStartWith(headline)
  expect(single.text).toEndWith('…')
  expect(single.entities[0].length).toBe(headline.length)
  expect(single.entities[1].offset).toBe(headline.length + 1)
  const batch = JSON.parse(render(forum, [item, sample], 'id', 'rss.digest', 'now'))
  expect(batch.reply_markup).toBeUndefined()
  expect(batch.text).toContain('2. ' + sample.title)
  expect(batch.entities.filter((e: { type: string }) => e.type === 'text_link')).toHaveLength(2)
  expect(() =>
    validate({
      ...forum,
      telegram: { ...forum.telegram, layout: 'Custom JSON' },
      template: '{"text":"wrong topic","message_thread_id":4}'
    })
  ).toThrow()
  globalThis.fetch = Object.assign(
    async () => Response.json({ ok: false, parameters: { retry_after: 150 } }, { status: 429 }),
    { preconnect: original.preconnect }
  )
  expect(await send({ ...forum, url: demo }, '{}', 'retry')).toEqual({ code: 429, retry: 150000 })
  expect(() => validate({ ...telegram, url: demo })).toThrow()
  expect(() => validate({ ...telegram, telegramChatId: '' })).toThrow()
  expect(JSON.parse(challenge(telegram, '123456'))).toEqual({
    chat_id: '@newsroom',
    text: 'CSBuddy verification code 123456'
  })
  expect(
    JSON.parse(
      render(
        {
          ...telegram,
          telegramChatId: '-100123',
          template: '{"chat_id":"@other","text":"{{title}}"}'
        },
        [sample],
        'id',
        'rss.test',
        'now'
      )
    ).chat_id
  ).toBe('-100123')
  db.run("INSERT INTO connections(id,config,status) VALUES('telegram',?,'paused')", [
    encrypt('telegram', telegram)
  ])
  queue(
    'telegram',
    telegram,
    [sample, sample].map((p) => ({
      ...p,
      published: new Date().toISOString(),
      title: 'a'.repeat(2200)
    }))
  )
  expect(
    db.query("SELECT id FROM deliveries WHERE connection='telegram' AND status='pending'").all()
  ).toHaveLength(2)
  for (const provider of ['Discord', 'ntfy'] as const) {
    db.run("DELETE FROM deliveries WHERE connection='telegram'")
    const notification = {
      ...c,
      provider,
      template: provider === 'Discord' ? templateFor(provider) : '{{message}}',
      format: provider === 'Discord' ? 'JSON' : 'Text'
    }
    queue(
      'telegram',
      notification,
      [sample, sample].map((p) => ({
        ...p,
        published: new Date().toISOString(),
        title: '📰'.repeat(550)
      }))
    )
    expect(
      db.query("SELECT id FROM deliveries WHERE connection='telegram' AND status='pending'").all()
    ).toHaveLength(2)
  }
  const queued = () =>
    db
      .query<{ id: string; body: string }, []>(
        "SELECT id,body FROM deliveries WHERE connection='telegram' AND status='pending'"
      )
      .all()
      .map((row) => box.decrypt<{ body: string }>('telegram', 'delivery', row.id, row.body))
  for (const provider of Object.keys(layouts) as Provider[]) {
    for (const style of layouts[provider]) {
      const payload = {
        ...defaults,
        ...preset(provider),
        style,
        fields: ['title', 'url'],
        silent: true,
        poll: provider === 'Discord' ? 'Read {{title}}?' : '',
        actionUrl: provider === 'Gotify' ? 'https://example.org/ack' : '',
        sourceButton: true,
        image: 'https://example.org/photo.png'
      }
      const app = schema.parse({
        ...c,
        provider,
        payload,
        template: templateFor(provider),
        format: formatFor(provider, style)
      })
      validate(app)
      const raw = render(app, [sample], 'id', 'rss.test', 'now')
      const result = app.format === 'JSON' ? JSON.parse(raw) : raw
      if (style === 'Embeds') {
        expect(result.embeds[0].image.url).toBe(payload.image)
        expect(result.flags).toBe(4096)
        expect(result.poll.question.text).toBe('Read ' + sample.title + '?')
        expect(result.poll.answers).toHaveLength(2)
        expect(() => validate({ ...app, payload: { ...payload, answers: 'Only one' } })).toThrow()
        globalThis.fetch = Object.assign(
          async () => Response.json({ retry_after: 1.75 }, { status: 429 }),
          { preconnect: original.preconnect }
        )
        expect((await send(app, raw, 'test')).retry).toBe(1750)
        expect(result.components[0].components[0].url).toBe(sample.url)
        expect(result.allowed_mentions.parse).toEqual([])
        const forum = { ...app, forum: '{{title}}', tags: '12, 34' }
        expect(JSON.parse(render(forum, [sample], 'id', 'rss.test', 'now'))).toMatchObject({
          thread_name: sample.title,
          applied_tags: ['12', '34']
        })
        expect(JSON.parse(challenge(forum, '123456')).applied_tags).toEqual(['12', '34'])
        expect(() => validate({ ...forum, thread: '123' })).toThrow()
      }
      if (style === 'Block Kit') {
        expect(result.blocks[1].accessory.url).toBe(sample.url)
        const slack = { ...app, thread: '1700000000.000001' }
        expect(JSON.parse(challenge(slack, '123456')).thread_ts).toBe(slack.thread)
        expect(JSON.parse(render(slack, [sample], 'id', 'rss.test', 'now')).thread_ts).toBe(
          slack.thread
        )
      }
      if (provider === 'Gotify') {
        expect(result.extras['client::action'].buttons[0].http).toEqual({
          method: 'POST',
          url: payload.actionUrl
        })
        expect(result.extras['client::notification'].click.url).toBe(sample.url)
      }
      if (provider === 'ntfy' && style === 'Markdown') {
        const h = notificationHeaders(app, sample)
        expect(h['X-Markdown']).toBe('yes')
        expect(JSON.parse(h['X-Actions'])[0].url).toBe(sample.url)
        expect(JSON.parse(h['X-Actions'])[1].url).toBe(sample.source.url)
        const sent: Headers[] = []
        globalThis.fetch = Object.assign(
          async (_input: Parameters<typeof fetch>[0], options?: RequestInit) => {
            sent.push(new Headers(options?.headers))
            return new Response(null, { status: 204 })
          },
          { preconnect: original.preconnect }
        )
        await send(app, challenge(app, '123456'), 'verify')
        await send({ ...app, headers: '{"X-Priority":"5"}' }, raw, 'test', undefined, {
          ...h,
          'X-Title': 'Günlük'
        })
        expect(sent[0].has('X-Actions')).toBeFalse()
        expect(sent[1].get('X-Priority')).toBe('5')
        expect(sent[1].get('X-Title')).toBe(
          '=?UTF-8?B?' + Buffer.from('Günlük').toString('base64') + '?='
        )
        expect(sent[1].get('X-Actions')).toBe(h['X-Actions'])
        expect(() =>
          validate({ ...app, payload: { ...payload, cache: false, delay: '5m' } })
        ).toThrow()
      }
      if (style === 'Array') expect(result[0].title).toBe(sample.title)
      if (style === 'Article list') {
        expect(result[payload.root][0]).toEqual({ title: sample.title, url: sample.url })
        expect(() => validate({ ...app, payload: { ...payload, root: 'event' } })).toThrow()
      }
      if (['Embeds', 'Block Kit', 'Form', 'Per article'].includes(style)) {
        db.run("DELETE FROM deliveries WHERE connection='telegram'")
        const posts = Array.from(
          { length: style === 'Block Kit' ? 30 : style === 'Embeds' ? 11 : 2 },
          (_, i) => ({ ...sample, published: new Date().toISOString(), url: sample.url + i })
        )
        queue('telegram', app, posts)
        const requests = queued()
        expect(requests.length).toBeGreaterThan(1)
        for (const post of posts)
          expect(
            requests.filter((r) =>
              style === 'Form'
                ? new URLSearchParams(r.body).get('url') === post.url
                : r.body.includes(JSON.stringify(post.url))
            )
          ).toHaveLength(1)
      }
    }
  }
  db.run("DELETE FROM connections WHERE id='telegram'")
  const setup = { ...emptySetup, server: 'https://example.org/notify/', credential: 'fake' }
  expect(destination({ ...c, provider: 'Gotify' }, setup, false)).toMatchObject({
    url: 'https://example.org/notify/message',
    headers: '{"X-Gotify-Key":"fake"}',
    missing: false
  })
  expect(destination({ ...c, provider: 'ntfy' }, { ...setup, topic: 'cs' }, false)).toMatchObject({
    url: 'https://example.org/notify/cs',
    headers: '{"Authorization":"Bearer fake"}',
    missing: false
  })
  expect(
    destination({ ...c, provider: 'ntfy' }, { ...setup, topic: '../cs' }, false).missing
  ).toBeTrue()
  expect(
    destination(
      { ...c, provider: 'n8n', url: 'https://example.org/webhook-test/id' },
      emptySetup,
      false
    ).missing
  ).toBeTrue()
  expect(
    destination(
      { ...c, provider: 'Make', url: 'https://example.org/hook' },
      { ...emptySetup, credential: 'fake' },
      false
    ).headers
  ).toBe('{"x-make-apikey":"fake"}')
  expect(
    destination(
      { ...c, provider: 'n8n', url: 'https://example.org/hook' },
      { ...setup, authentication: 'Basic', username: 'test' },
      false
    ).headers
  ).toBe(JSON.stringify({ Authorization: 'Basic ' + btoa('test:fake') }))
  expect(
    destination(
      { ...c, provider: 'n8n', url: 'https://example.org/hook' },
      { ...setup, authentication: 'Header', headerName: 'X-Webhook-Key' },
      false
    ).headers
  ).toBe('{"X-Webhook-Key":"fake"}')
  for (const provider of Object.keys(templates) as Provider[]) {
    const fixture = liveFixture(provider, {
      url: provider === 'Telegram' ? telegram.url : demo,
      chatId: telegram.telegramChatId
    })
    expect(fixture.body).toContain('CSBuddy integration test')
    const recipe = encodeRecipe({
      ...fixture.app,
      headers: 'hidden',
      secret: 'hidden',
      name: 'hidden',
      template: 'hidden',
      query: '数据库',
      thread: 'hidden',
      payload: fixture.app.payload
        ? { ...fixture.app.payload, image: 'hidden', actionUrl: 'hidden' }
        : undefined
    })
    expect(decodeURIComponent(recipe)).not.toContain('hidden')
    expect(decodeURIComponent(recipe)).not.toContain('fake_token')
    expect(decodeURIComponent(recipe)).not.toContain('@newsroom')
    const restored = decodeRecipe(recipe)
    expect(restored).toMatchObject({
      provider,
      url: '',
      telegramChatId: '',
      headers: '',
      secret: '',
      query: '数据库'
    })
    const unsafe = encodeURIComponent(
      JSON.stringify({ ...JSON.parse(decodeURIComponent(recipe)), url: demo, headers: 'hidden' })
    )
    expect(decodeRecipe(unsafe).url).toBe('')
  }
  // A ranking can change long after the last discovery. Only opens and views count.
  const { count } = await import('../web/app/rss/metrics')
  const { current } = await import('../shared/rss/publication')
  const [first, second, third, fourth] = current(rss).initial
  const request = new Request('https://example.org/')
  for (const [index, post] of [first, second, third].entries())
    for (let n = 0; n <= index; n++) {
      request.headers.set('x-open-key', crypto.randomUUID())
      count(request, post, n ? 'reader' : 'view', crypto.randomUUID())
      // Repeated clicks on the first post must not move it above the second.
      if (index === 0)
        for (let repeat = 0; repeat < 5; repeat++)
          count(request, post, 'publisher', crypto.randomUUID())
    }
  count(request, fourth, 'share')
  const counters = new Database(Bun.env.CSBUDDY_OUTBOUND_DB!)
  counters.run('UPDATE counts SET bucket=bucket-26 WHERE article=?', [third.articleId!])
  counters.close()
  const daily = {
    ...initial,
    url: demo,
    name: 'Top two',
    schedule: 'Daily',
    mostRead: '24h' as const,
    limit: 2
  }
  const weekly = { ...daily, mostRead: '7d' as const, schedule: 'Weekly' }
  expect(schema.parse({ ...daily, mostRead: undefined }).mostRead).toBe('')
  expect(schema.safeParse({ ...daily, mostRead: '30d' }).success).toBeFalse()
  expect(decodeRecipe(encodeRecipe(weekly))).toMatchObject({ mostRead: '7d', limit: 2 })
  expect(matches(daily, first)).toBeFalse()
  expect(matches(daily, { ...first, opens: 3, expiresAt: now - 1 })).toBeFalse()
  async function rankedFeed(config: typeof daily | typeof weekly) {
    const created = await (await postRequest('', { ...config, feedOnly: true, url: '' })).json()
    const key = feedToken(created.id)!
    const feed = readFeed(key + '.json', null)
    expect(feed.status).toBe(200)
    return (await feed.json()).items.map((p: Article) => p.url)
  }
  expect(await rankedFeed(daily)).toEqual([second.url, first.url])
  expect(await rankedFeed(weekly)).toEqual([third.url, second.url])
  expect(await rankedFeed({ ...weekly, exclude: third.title, limit: 1 })).toEqual([second.url])
  expect(await rankedFeed({ ...weekly, query: 'no such match' })).toEqual([])
  const sends: { event: string; articles: Article[] }[] = []
  globalThis.fetch = Object.assign(
    async (_input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      sends.push(JSON.parse(String(options?.body)))
      return new Response(null, { status: 204 })
    },
    { preconnect: original.preconnect }
  )
  function startRanked(config: typeof daily | typeof weekly) {
    db.run("INSERT INTO connections(id,config,status) VALUES('rank',?,'pending')", [
      encrypt('rank', config)
    ])
    activate('rank', config)
    expect(db.query("SELECT 1 FROM routes WHERE connection='rank'").get()).toBeNull()
  }
  startRanked(weekly)
  await tick()
  expect(sends).toHaveLength(0)
  db.run("UPDATE wakeups SET ranked_since=0,due=0 WHERE connection='rank'")
  await tick()
  expect(sends).toHaveLength(1)
  expect(sends[0].event).toBe('rss.digest')
  expect(sends[0].articles.map((p) => [p.url, p.opens])).toEqual([
    [third.url, 3],
    [second.url, 2]
  ])
  db.run("UPDATE wakeups SET due=0 WHERE connection='rank'")
  await tick()
  expect(sends).toHaveLength(1)
  db.run("DELETE FROM connections WHERE id='rank'")
  startRanked({ ...daily, schedule: 'Instant', limit: 1 })
  await tick()
  db.run("UPDATE wakeups SET due=0 WHERE connection='rank'")
  await tick()
  expect(sends).toHaveLength(2)
  expect(sends[1].articles[0].url).toBe(second.url)
  db.run("DELETE FROM connections WHERE id='rank'")
  console.log(
    'Verified Most Read periods, filters, ranked feeds, scheduled snapshots and instant deduplication.'
  )
  for (const topics of [['DEV.to'], ['DEV.to', 'Personal Blogs']]) {
    const config = { ...initial, topics }
    db.run("INSERT INTO connections(id,config,status) VALUES('platform',?,'pending')", [
      encrypt('platform', config)
    ])
    activate('platform', config)
    const entry = {
      ...post,
      url: 'https://dev.to/author/test-' + topics.length,
      source: { name: 'Author', url: 'https://dev.to/author', topic: 'Personal Blogs' }
    }
    rss.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)', [
      entry.url,
      JSON.stringify(entry),
      now
    ])
    ingest()
    expect(db.query("SELECT count(*) FROM items WHERE connection='platform'").values()).toEqual([
      [1]
    ])
    db.run("DELETE FROM connections WHERE id='platform'")
  }
  for (const provider of Object.keys(templates) as Provider[]) {
    const config = {
      ...c,
      provider,
      telegramChatId: '@newsroom',
      ntfyPriority: 4,
      ntfyTags: 'newspaper,computer',
      secret: 'fixture',
      format: provider === 'ntfy' ? 'Text' : 'JSON',
      template: provider === 'ntfy' ? '{{message}}' : templateFor(provider)
    }
    let delivered = false
    globalThis.fetch = Object.assign(
      async (_input: Parameters<typeof fetch>[0], options?: RequestInit) => {
        const body = String(options?.body)
        const headers = new Headers(options?.headers)
        expect(headers.get('x-csbuddy-signature')).toBe(
          'sha256=' + createHmac('sha256', config.secret).update(body).digest('hex')
        )
        expect(headers.get('x-csbuddy-unsubscribe')).toBe(stop)
        expect(body).toContain(sample.title)
        if (provider === 'ntfy') {
          expect(headers.get('X-Priority')).toBe('4')
          expect(headers.get('X-Tags')).toBe('newspaper,computer')
        }
        if (provider === 'Telegram') {
          expect(JSON.parse(body).chat_id).toBe('@newsroom')
          expect(body).not.toContain(stop)
        }
        if (['Discord', 'Slack', 'Gotify', 'ntfy'].includes(provider)) expect(body).toContain(stop)
        delivered = true
        return new Response(null, { status: 204 })
      },
      { preconnect: original.preconnect }
    )
    await send(config, render(config, [sample], 'delivery', 'rss.test', 'now'), 'delivery', stop)
    expect(delivered).toBeTrue()
  }
  console.log(
    `Verified private feeds, scoped tokens, XML parsing, ETags and ${Object.keys(templates).length} provider payloads.`
  )
  console.log('Verified lifecycle deadlines, recovery, key revocation and unsubscribe scope.')
  console.log('Verified RSS delivery, filters, schedule, retry identity and URL deduplication.')
} finally {
  globalThis.fetch = original
  rss.close()
  db.close()
  rmSync(root, { recursive: true, force: true })
}
