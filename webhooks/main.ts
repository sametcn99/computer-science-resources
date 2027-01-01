import { drainOnSignal } from './shutdown'
import { authorized } from '../security/service'
import { metrics } from './metrics'
import { deliveryError } from '../shared/delivery-status'
import { notificationHeaders, tooLarge } from '../shared/payloads'
import { render, sampleFor } from '../shared/connections'
import { payloadProblem } from '../shared/payloads'
import { telegramDefaults, validThread } from '../shared/telegram'
import { feedToken, rotateFeed, readFeed } from './feeds'
import { randomBytes, randomInt } from 'node:crypto'
import { remote, invoke, send, register } from './remote'
import { challenge, schema, validate } from './config'
import {
  activate,
  recent,
  reserveDelivery,
  indexConnection,
  day,
  endpointIndex,
  unsubscribe,
  allowed,
  cleanup,
  db,
  box,
  management,
  remove,
  decrypt,
  encrypt,
  latest,
  testDelivery,
  tick,
  type Row
} from './store'
import type { Config } from '../shared/connections'

const hash = (value: string) => Bun.SHA256.hash(value, 'hex')
const key = () => randomBytes(32).toString('hex')
const fail = (error: string, status = 400) => Response.json({ error }, { status })
async function recover(url: string, code?: string) {
  if (typeof url !== 'string' || url.length > 4096 || !URL.canParse(url))
    return fail('Enter the complete webhook URL.')
  const endpoint = endpointIndex(url)
  const now = Date.now()
  if (code !== undefined) {
    if (typeof code !== 'string' || !allowed('redeem:' + endpoint, 5, 600000))
      return fail('Too many attempts. Try again later.', 429)
    const token = key()
    const row = db
      .query<{ id: string }, [string, string, number]>(
        `SELECT id FROM connections WHERE endpoint=? AND recovery_hash=? AND recovery_until>? AND status IN ('active','paused') AND recovery_enabled=1`
      )
      .get(endpoint, box.mac('proof', endpoint, code), now)
    if (!row) return fail('Invalid or expired recovery code.')
    db.run('UPDATE connections SET hash=?,recovery_hash=NULL,recovery_until=NULL WHERE id=?', [
      management(row.id, 'Bearer ' + token),
      row.id
    ])
    return Response.json({ id: row.id, token })
  }
  if (!allowed('recover:global', 60) || !allowed('recover:' + endpoint, 3))
    return fail('Try again later.', 429)
  const rows = db
    .query<Row, [string]>(
      "SELECT * FROM connections WHERE endpoint=? AND recovery_enabled=1 AND status IN ('active','paused')"
    )
    .all(endpoint)
  for (const row of rows) {
    const config: Config = decrypt(row.id, row.config)
    // A Telegram channel can be public. Never publish recovery credentials there.
    if (config.provider === 'Telegram') continue
    const proof = randomBytes(16).toString('hex')
    db.run('UPDATE connections SET recovery_hash=?,recovery_until=? WHERE id=?', [
      box.mac('proof', endpoint, proof),
      now + 600000,
      row.id
    ])
    // Never use the submitted URL, headers or template for proof of ownership.
    void send(config, challenge(config, proof, true), 'recovery').catch(() => {})
  }
  return Response.json({ requested: true })
}
// Short-lived, single-process draft verification. Never persist draft credentials.
const drafts = new Map<
  string,
  { destination: string; challenge: string; expires: number; tries: number; verified: boolean }
>()
export async function handle(request: Request) {
  const [, id, action, extra] = new URL(request.url).pathname.split('/')
  const method = request.method
  if (extra || request.headers.get('x-csbuddy') !== 'connections') return fail('Invalid request')
  if (id === 'feeds' && method === 'GET' && action)
    return readFeed(action, request.headers.get('if-none-match'))
  const client = request.headers.get('x-csbuddy-client')
  if (
    client &&
    method === 'POST' &&
    (!id || id === 'recover') &&
    !allowed('client:' + box.mac('client', client), 15)
  )
    return fail('Hourly connection request limit reached.', 429)
  const body = method === 'GET' || method === 'DELETE' ? {} : await request.json()
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Invalid body.')
  if (method === 'GET' && id === 'transport' && !action)
    return Response.json(remote ? await invoke('/transport', {}) : {})
  if (method === 'POST' && id === 'recover' && !action) {
    if (remote)
      body.url = (await invoke('/index', { packet: body.packet, config: { url: body.url } })).url
    return recover(body.url, body.code)
  }
  if (method === 'POST' && action === 'unsubscribe') {
    if (!unsubscribe(id, body.token)) return fail('Invalid or expired unsubscribe link.', 404)
    return Response.json({ stopped: true })
  }
  const row = id
    ? db
        .query<Row, [string, string]>('SELECT * FROM connections WHERE id=? AND hash=?')
        .get(id, management(id, request.headers.get('authorization') ?? ''))
    : null
  if (id && !row) return fail('Check your recovery key.', 404)
  const current = row ? decrypt(row.id, row.config) : undefined
  if (method === 'GET' && !action && row && current) {
    const deliveries = db
      .query(
        'SELECT id,status,code,created,due,duration,attempts,attempted FROM deliveries WHERE connection=? ORDER BY created DESC LIMIT 30'
      )
      .all(id)
    const last = db
      .query<{ attempted: number; code: number }, [string]>(
        'SELECT attempted,code FROM deliveries WHERE connection=? AND attempted IS NOT NULL ORDER BY attempted DESC LIMIT 1'
      )
      .get(id)
    return Response.json({
      lastAttempt: last?.attempted,
      lastCode: last?.code,
      id,
      status: row.status,
      deleteAt: row.delete_at,
      pauseReason: row.pause_reason,
      stats: db
        .query(`SELECT max(attempted) FILTER(WHERE status='success') lastDelivered,count(*) FILTER(WHERE status='success') delivered,
      count(*) FILTER(WHERE status='failed') failed,
      count(*) FILTER(WHERE status IN ('pending','sending')) pending
      FROM deliveries WHERE connection=?`)
        .get(id),
      config: {
        ...current,
        telegramChatId: remote ? '' : current.telegramChatId,
        url: '',
        headers: '',
        secret: ''
      },
      host: current.feedOnly ? '' : new URL(current.url).hostname,
      feedToken: feedToken(id),
      deliveries
    })
  }
  if (method === 'DELETE' && row) {
    remove(id)
    return Response.json({})
  }
  if (method === 'POST' && row && current && action) {
    if (action === 'secure') {
      db.run(
        'UPDATE connections SET recovery_enabled=0,recovery_hash=NULL,recovery_until=NULL WHERE id=?',
        [id]
      )
      return Response.json({})
    }
    if (action === 'verify' && row.status === 'pending') {
      if (
        !allowed('verify:' + id, 5, 600000) ||
        row.expires < Date.now() ||
        box.mac('challenge', id, String(body.code)) !== row.challenge
      )
        return fail('Invalid or expired code. Save again for a new code.')
      db.transaction(() => activate(id, current))()
    } else if (
      action === 'webhook-recovery' &&
      !current.feedOnly &&
      current.provider !== 'Telegram' &&
      row.status !== 'pending' &&
      typeof body.enabled === 'boolean'
    ) {
      db.run(
        'UPDATE connections SET recovery_enabled=?,recovery_hash=NULL,recovery_until=NULL WHERE id=?',
        [Number(body.enabled), id]
      )
    } else if (action === 'rotate') {
      const token = key()
      db.run('UPDATE connections SET hash=?,recovery_hash=NULL WHERE id=?', [
        management(id, 'Bearer ' + token),
        id
      ])
      return Response.json({ token })
    } else if (row.status === 'pending') return fail('Verify your destination first.')
    else if (action === 'pause' && row.status === 'active')
      db.run(
        "UPDATE connections SET status='paused',pause_reason='manual',delete_at=? WHERE id=?",
        [Date.now() + 90 * day, id]
      )
    else if (action === 'resume' && row.status === 'paused') {
      if (current.mostRead) indexConnection(id, current)
      db.run(
        "UPDATE connections SET status='active',cursor=?,failures=0,first_failure=NULL,delete_at=NULL,pause_reason=NULL WHERE id=?",
        [latest(), id]
      )
    } else if (action === 'rotate-feed' && row.status === 'active') rotateFeed(id)
    else if (action === 'disable-feed' && !current.feedOnly)
      db.run('DELETE FROM personal_feeds WHERE connection=?', [id])
    else if (action === 'test' && !current.feedOnly && row.status === 'active') {
      if (!allowed('test:' + id, 10)) return fail('Test limit reached.', 429)
      testDelivery(id, current)
    } else if (action === 'retry' && row.status === 'active') {
      const retried = db
        .query(
          "UPDATE deliveries SET status='pending',due=?,attempts=0 WHERE connection=? AND id=? AND status='failed' AND body IS NOT NULL"
        )
        .run(Date.now(), id, body.delivery)
      if (!retried.changes)
        return fail('Cannot retry this delivery. Check the template and test again.')
    } else return fail('Unsupported action')
    return Response.json({})
  }
  if (action || (id ? method !== 'PATCH' : method !== 'POST')) return fail('Invalid operation')
  const parsed = schema.safeParse({
    ...body,
    url: body.feedOnly ? '' : body.url || current?.url || '',
    headers: body.headers || (!body.url || body.url === current?.url ? current?.headers : '') || '',
    secret: body.secret || (!body.url || body.url === current?.url ? current?.secret : '') || ''
  })
  if (!parsed.success) return fail('Check ' + parsed.error.issues[0].path.join('.'))
  let config: Config = parsed.data
  if (current && !!current.feedOnly !== config.feedOnly)
    return fail('Create a separate connection for this destination.')
  if (config.feedOnly && body.preview) return fail('Only webhooks support draft tests.')
  if (config.feedOnly) {
    config.telegramChatId = ''
    config.headers = ''
    config.secret = ''
    const idForFeed = id || crypto.randomUUID()
    const token = key()
    if (!row && !allowed('new-feeds', 120)) return fail('Feed creation limit reached.', 429)
    db.transaction(() => {
      if (row) {
        db.run('UPDATE connections SET config=? WHERE id=?', [encrypt(id, config), id])
        db.run('UPDATE personal_feeds SET updated=? WHERE connection=?', [Date.now(), id])
      } else {
        db.run("INSERT INTO connections(id,hash,config,status,epoch) VALUES(?,?,?,'active',?)", [
          idForFeed,
          management(idForFeed, 'Bearer ' + token),
          encrypt(idForFeed, config),
          crypto.randomUUID()
        ])
        rotateFeed(idForFeed)
      }
    })()
    return Response.json({ id: idForFeed, token: row ? undefined : token })
  }
  const connection = id || crypto.randomUUID()
  if (remote) {
    try {
      config = await register(
        { ...config, url: body.url || '', headers: body.headers || '', secret: body.secret || '' },
        connection,
        current,
        body.packet
      )
    } catch {
      return fail('Check destination credentials and settings.')
    }
  }
  const problem = payloadProblem(config)
  if (problem) return fail(problem)
  if (!config.url) return fail('Enter a webhook URL.')
  if (!remote && current && current.provider !== config.provider && !body.url)
    return fail('Enter a new destination when switching apps.')
  try {
    if (config.provider === 'Telegram' && !config.telegram) {
      const thread = String(JSON.parse(config.template).message_thread_id ?? '')
      if (!validThread(thread)) return fail('Enter a valid Telegram topic ID.')
      config.telegram = { ...telegramDefaults, layout: 'Custom JSON', thread }
    }
    if (!remote) validate(config)
  } catch {
    if (config.provider === 'Telegram')
      return fail('Check your Telegram bot token, chat ID, JSON text and delivery settings.')
    return fail('Check template, headers, quiet hours and time zone.')
  }
  const changed =
    !row ||
    !current ||
    row.status === 'pending' ||
    row.status === 'stopped' ||
    config.url !== current.url ||
    config.provider !== current.provider ||
    (config.forum || '') !== (current.forum || '') ||
    (config.tags || '') !== (current.tags || '') ||
    (config.thread || '') !== (current.thread || '') ||
    (config.provider === 'Telegram' &&
      (config.telegramChatId !== current.telegramChatId ||
        (config.telegram?.thread || '') !== (current.telegram?.thread || ''))) ||
    config.headers !== current.headers ||
    config.method !== current.method
  if (!remote && current && (config.url !== current.url || config.provider !== current.provider)) {
    config.headers = body.headers || ''
    config.secret = body.secret || ''
  }
  const destination = hash(
    JSON.stringify([
      id,
      config.provider,
      config.url,
      config.headers,
      config.method,
      config.thread || '',
      config.tags || '',
      config.forum || '',
      config.telegramChatId,
      config.telegram?.thread || ''
    ])
  )
  for (const [k, v] of drafts) if (v.expires <= Date.now()) drafts.delete(k)
  const draft = drafts.get(body.draftId)
  const verified = draft?.verified && draft.destination === destination
  if (body.preview) {
    if (!['start', 'send'].includes(body.preview)) return fail('Unknown preview operation.')
    if (row && row.status !== 'active') return fail('Only active connections can test edits.')
    if (body.preview === 'send' && changed && !verified) {
      if (!draft || draft.destination !== destination || draft.tries >= 5)
        return fail('Verify this destination again.')
      draft.tries++
      if (!/^\d{6}$/.test(body.draftCode) || draft.challenge !== hash(String(body.draftCode)))
        return fail('Incorrect verification code.')
      draft.verified = true
    }
    if (!changed || body.preview === 'send' || verified) {
      const bucket = id || endpointIndex(config.url)
      if (!allowed('test:' + bucket, 10) || reserveDelivery(config, bucket))
        return fail('Test rate limit reached. Wait before retrying.', 429)
      const post = recent(config, 1)[0] ?? sampleFor(config)
      const delivery = crypto.randomUUID()
      const content = render(config, [post], delivery, 'rss.test', new Date().toISOString())
      if (
        tooLarge(config, content) ||
        Buffer.byteLength(content) > 262144 ||
        (config.provider === 'ntfy' && Buffer.byteLength(content) > 4096) ||
        (config.provider === 'Telegram' && JSON.parse(content).text.length > 4096) ||
        (config.provider === 'Discord' &&
          config.format === 'JSON' &&
          JSON.parse(content)?.content?.length > 2000)
      )
        return fail(deliveryError(413))
      const response = await send(
        config,
        content,
        delivery,
        undefined,
        notificationHeaders(config, post)
      ).catch(() => null)
      if (!response || response.code < 200 || response.code >= 300)
        return fail(deliveryError(response?.code ?? 0))
      return Response.json({ sent: true, code: response.code })
    }
  }
  const code = String(randomInt(100000, 1000000))
  if (changed && !verified) {
    if (
      !allowed('create', 60) ||
      !allowed('challenge-host:' + box.mac('host', new URL(config.url).hostname), 20) ||
      !allowed('challenge:' + endpointIndex(config.url), 5)
    )
      return fail('Verification limit reached. Wait for the hourly limit to reset.', 429)
    if (
      (!current || config.url !== current.url) &&
      db
        .query('SELECT 1 FROM connections WHERE endpoint=? LIMIT 1 OFFSET 9')
        .get(endpointIndex(config.url))
    )
      return fail('Destination connection limit reached.', 429)
    const response = await send(config, challenge(config, code), 'verification').catch(() => null)
    if (
      (!response || response.code < 200 || response.code >= 300) &&
      config.provider === 'Telegram'
    )
      return fail(
        response?.code === 429
          ? 'Telegram is rate limiting this bot. Try again later.'
          : response?.code === 401
            ? 'Telegram rejected the bot token. Check it in BotFather.'
            : response?.code === 403
              ? 'Start the bot or give it permission to post in this chat.'
              : 'Telegram verification failed. Check the chat ID, topic ID and bot posting permissions.'
      )
    if (!response || response.code < 200 || response.code >= 300)
      return fail('Verification failed. ' + deliveryError(response?.code ?? 0))
    if (body.preview) {
      const draftId = key()
      drafts.set(draftId, {
        destination,
        challenge: hash(code),
        tries: 0,
        expires: Date.now() + 600000,
        verified: false
      })
      return Response.json({ draftId })
    }
  }
  const token = key()

  const expires = Date.now() + 600000
  const endpoint = endpointIndex(config.url)
  // Recheck after the network await, before committing concurrent creations.
  if (
    (!current || config.url !== current.url) &&
    db.query('SELECT 1 FROM connections WHERE endpoint=? LIMIT 1 OFFSET 9').get(endpoint)
  )
    return fail('Destination connection limit reached.', 429)
  if (remote) await invoke('/commit', { owner: connection, ref: config.secret })
  const pendingUntil = Date.now() + day
  if (row) {
    const updated = db.transaction(() => {
      const update = db
        .query(
          `UPDATE connections SET config=?,status=?,challenge=?,expires=? WHERE id=? AND hash=? AND config=? AND status=?`
        )
        .run(
          encrypt(id, config),
          changed ? 'pending' : row.status,
          box.mac('challenge', id, code),
          expires,
          id,
          management(id, request.headers.get('authorization') ?? ''),
          row.config,
          row.status
        )
      if (!update.changes) return false
      if ((current?.mostRead || '') !== config.mostRead) {
        db.run('DELETE FROM items WHERE connection=? AND article IS NOT NULL', [id])
        db.run('UPDATE connections SET cursor=? WHERE id=?', [latest(), id])
      }
      indexConnection(id, config)
      db.run('UPDATE personal_feeds SET updated=? WHERE connection=?', [Date.now(), id])
      if (remote && current && current.secret !== config.secret)
        db.run('INSERT OR IGNORE INTO retired VALUES(?,?)', [id, current.secret])
      if (changed) {
        db.run(
          `UPDATE connections SET delete_at=?,pause_reason=NULL,recovery_hash=NULL,recovery_enabled=0,old_stop=NULL,epoch=?,endpoint=? WHERE id=?`,
          [
            row.status === 'pending' ? row.delete_at : pendingUntil,
            crypto.randomUUID(),
            endpoint,
            id
          ]
        )
        db.run('DELETE FROM items WHERE connection=?', [id])
        db.run('DELETE FROM deliveries WHERE connection=?', [id])
      }
      return true
    })()
    if (!updated) return fail('Connection changed. Refresh and try again.', 409)
  } else
    db.run(
      "INSERT INTO connections(id,hash,config,status,challenge,expires,cursor,delete_at,endpoint,epoch) VALUES(?,?,?,'pending',?,?,?,?,?,?)",
      [
        connection,
        management(connection, 'Bearer ' + token),
        encrypt(connection, config),
        box.mac('challenge', connection, code),
        expires,
        latest(),
        pendingUntil,
        endpoint,
        crypto.randomUUID()
      ]
    )
  if (changed && verified) {
    drafts.delete(body.draftId)
    db.transaction(() => activate(connection, config))()
  }
  return Response.json({ id: connection, token: row ? undefined : token })
}
let heartbeat = 0
if (import.meta.main && !Bun.env.PRIVATE_RUNTIME) {
  cleanup()
  const server = Bun.serve({
    hostname: Bun.env.WEBHOOK_BIND ?? '127.0.0.1',
    port: 4318,
    maxRequestBodySize: 300000,
    async fetch(request) {
      try {
        if (
          new URL(request.url).pathname === '/internal/metrics' &&
          request.method === 'GET' &&
          !request.headers.has('x-csbuddy')
        )
          return Response.json(metrics(db), { headers: { 'Cache-Control': 'no-store' } })
        if (new URL(request.url).pathname === '/health')
          return new Response(null, { status: Date.now() - heartbeat < 60000 ? 204 : 503 })
        if (remote && !new URL(request.url).pathname.startsWith('/feeds/')) {
          const { auth, client, method, input } = await authorized(db, 'auth', request)
          return await handle(
            new Request(request.url, {
              method,
              body: input || undefined,
              headers: {
                'x-csbuddy': 'connections',
                authorization: auth,
                'x-csbuddy-client': client
              }
            })
          )
        }
        return await handle(request)
      } catch {
        return fail('Unable to process connection request.')
      }
    }
  })
  const lifecycle = drainOnSignal(server, db)
  if (remote)
    lifecycle.every(async () => {
      const rows = db
        .query<{ owner: string; ref: string }, []>('SELECT * FROM retired LIMIT 50')
        .all()
      for (const row of rows) {
        try {
          await invoke('/revoke', row)
          db.run('DELETE FROM retired WHERE ref=?', [row.ref])
        } catch {
          // Retry this reference during the next cleanup pass.
        }
      }
    }, 3000)
  lifecycle.every(async () => {
    cleanup()
  }, 60000)
  while (!lifecycle.draining) {
    try {
      const busy = await lifecycle.track(tick)
      heartbeat = Date.now()
      if (busy) {
        await Bun.sleep(10)
        continue
      }
    } catch {
      console.error('Webhook queue unavailable')
    }
    await Bun.sleep(1500)
  }
}
