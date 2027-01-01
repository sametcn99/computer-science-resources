import { drainOnSignal } from './shutdown'
import { credentialStore } from './credential-store'
import { readFileSync } from 'node:fs'
import { readKey } from '../security/box'
import { authorized, once } from '../security/service'
import { suite, unpack } from '../shared/transport'
import { schema, send, validate } from './config'

import { telegramTarget } from '../shared/telegram'

const dir = Bun.env.CREDENTIAL_STORAGE ?? '/credentials'
Bun.env.CREDENTIAL_STORAGE_REQUIRED = '1'
const { db, load, save, endpoint } = credentialStore(
  dir,
  readKey(Bun.env.CREDENTIAL_KEY_FILE ?? '/keys/credential', dir)
)
const pair = await suite.kem.deriveKeyPair(
  new Uint8Array(readFileSync((Bun.env.SERVICE_KEYS ?? '/keys') + '/hpke'))
)
const key = Buffer.from(await suite.kem.serializePublicKey(pair.publicKey)).toString('base64')
setInterval(() => db.run('DELETE FROM targets WHERE expires<?', [Date.now()]), 60000)
const server = Bun.serve({
  hostname: Bun.env.WEBHOOK_BIND ?? '127.0.0.1',
  port: 4320,
  maxRequestBodySize: 1048576,
  async fetch(request) {
    const path = new URL(request.url).pathname
    if (path === '/health') return new Response(null, { status: 204 })
    try {
      const data = await authorized(db, 'engine', request)
      if (path === '/transport') return Response.json({ key })
      if (path === '/prepare' || path === '/index') {
        let fields = data.config
        if (data.packet) {
          const opened = await unpack(
            pair,
            path === '/index' ? 'recover' : data.fresh ? 'new' : data.owner,
            data.packet
          )
          once(db, opened.nonce, opened.expires)
          fields = opened.fields
        }
        if (path === '/index') return Response.json({ url: endpoint(fields.url) })
        const c = schema.parse(data.config)
        const prior = data.previous ? load(data.previous) : null
        if (prior && prior.owner !== data.owner) throw Error('Wrong owner')
        const old = prior?.fields
        const same = old && old.provider === c.provider && (!fields.url || old.url === fields.url)
        const full = schema.parse({
          ...c,
          url: fields.url || (same ? old.url : ''),
          headers: fields.headers || (same ? old.headers : ''),
          secret: fields.secret || (same ? old.secret : ''),
          telegramChatId: fields.telegramChatId || (same ? old.telegramChatId : '')
        })
        validate(full)
        const url = new URL(full.url)
        if (
          url.username ||
          url.password ||
          (url.protocol !== 'https:' &&
            !(Bun.env.CSBUDDY_DEMO === '1' && full.url === 'http://127.0.0.1:4319/inbox'))
        )
          throw Error('Use HTTPS')
        return Response.json(save(data.owner, full))
      }
      if (path === '/commit' || path === '/revoke') {
        if (path === '/revoke' && !db.query('SELECT 1 FROM targets WHERE id=?').get(data.ref))
          return Response.json({})
        if (load(data.ref).owner !== data.owner) throw Error('Wrong owner')
        db.run(
          path === '/commit'
            ? 'UPDATE targets SET expires=NULL WHERE id=?'
            : 'DELETE FROM targets WHERE id=?',
          [data.ref]
        )
        return Response.json({})
      }
      if (path === '/send') {
        const c = schema.parse(data.c)
        const { fields } = load(c.secret)
        if (
          fields.method !== c.method ||
          fields.provider !== c.provider ||
          endpoint(fields.url) !== c.url
        )
          throw Error('Wrong target')
        const full = { ...c, ...fields }
        validate(full)
        let body = data.body
        if (c.provider === 'Telegram')
          body = JSON.stringify({
            ...JSON.parse(body),
            ...telegramTarget(full.telegramChatId, c.telegram?.thread)
          })
        return Response.json(await send(full, body, data.id, data.stop, data.notification))
      }
    } catch {
      return new Response(null, { status: 400 })
    }
    return new Response(null, { status: 404 })
  }
})
drainOnSignal(server, db)
