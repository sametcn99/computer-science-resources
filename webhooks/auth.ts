import { drainOnSignal } from './shutdown'
import { Database } from 'bun:sqlite'
import { existsSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { Box, equal, readKey, sha } from '../security/box'
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse
} from '@simplewebauthn/server'
import { signed } from '../security/service'

const dir = Bun.env.AUTH_STORAGE ?? '/auth'
mkdirSync(dir, { recursive: true, mode: 0o700 })
const file = dir + '/auth.sqlite'
const fresh = !existsSync(file)
if (fresh && Bun.env.ENGINE_SERVICE) throw Error('Missing authentication database')
const db = new Database(file)
const box = new Box(db, readKey(Bun.env.AUTH_KEY_FILE ?? '/keys/auth', dir), 'auth', fresh)
db.run(`PRAGMA secure_delete=ON; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS sessions(s TEXT PRIMARY KEY,created INTEGER,last INTEGER);
CREATE TABLE IF NOT EXISTS grants(s TEXT REFERENCES sessions ON DELETE CASCADE,id TEXT,cap TEXT,issued INTEGER,PRIMARY KEY(s,id));
CREATE TABLE IF NOT EXISTS factors(id TEXT PRIMARY KEY,pub TEXT,backup TEXT);
CREATE TABLE IF NOT EXISTS challenges(n TEXT PRIMARY KEY,s TEXT,id TEXT,op TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS events(id TEXT,kind TEXT,at INTEGER);
CREATE TABLE IF NOT EXISTS scoped(hash TEXT PRIMARY KEY,id TEXT,scopes TEXT,cap TEXT,expires INTEGER,used INTEGER);
CREATE TABLE IF NOT EXISTS pairs(hash TEXT PRIMARY KEY,id TEXT,cap TEXT,expires INTEGER);
CREATE INDEX IF NOT EXISTS sessions_by_owner ON grants(id);
CREATE INDEX IF NOT EXISTS scopes_by_owner ON scoped(id);
CREATE INDEX IF NOT EXISTS pairs_by_owner ON pairs(id);
CREATE INDEX IF NOT EXISTS activity ON events(id,at);`)
const engine = Bun.env.ENGINE_SERVICE ?? 'http://127.0.0.1:4318'
const origin = new URL(
  Bun.env.CSBUDDY_DEMO === '1'
    ? 'http://localhost:3010'
    : (Bun.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
)
const cookie = origin.protocol === 'https:' ? '__Host-csbuddy-session' : 'csbuddy-demo'
const token = () => randomBytes(32).toString('hex')
const deny = (status = 403) =>
  Response.json({ error: 'Check your access or sign in again.' }, { status })
const min = 60000
function purge() {
  const now = Date.now()
  db.run('DELETE FROM sessions WHERE last<? OR created<?', [now - 30 * min, now - 720 * min])
  for (const table of ['scoped', 'challenges', 'pairs'])
    db.run('DELETE FROM ' + table + ' WHERE expires<=?', [now])
  db.run('DELETE FROM events WHERE at<?', [now - 30 * 86400000])
  db.run(
    "DELETE FROM data_keys WHERE owner!='$index' AND NOT EXISTS(SELECT 1 FROM grants WHERE id=owner) AND NOT EXISTS(SELECT 1 FROM pairs WHERE id=owner) AND NOT EXISTS(SELECT 1 FROM scoped WHERE id=owner)"
  )
}
setInterval(purge, min)
function event(id: string, kind: string) {
  db.run('INSERT INTO events VALUES (?,?,?)', [id, kind, Date.now()])
}
function revoke(id: string) {
  for (const table of ['grants', 'scoped', 'pairs', 'challenges'])
    db.run('DELETE FROM ' + table + ' WHERE id=?', [id])
  db.run('DELETE FROM data_keys WHERE owner=?', [id])
}
function grant(s: string, id: string, bearer: string) {
  db.run('INSERT OR REPLACE INTO grants VALUES(?,?,?,?)', [
    s,
    id,
    box.encrypt(id, 'grant', s, bearer),
    Date.now()
  ])
}
function challenge(s: string, id: string, op: string, n: string) {
  db.run('INSERT INTO challenges VALUES(?,?,?,?,?)', [n, s, id, op, Date.now() + 2 * min])
}
function consume(s: string, id: string, op: string, n: string) {
  if (
    !db
      .query('DELETE FROM challenges WHERE n=? AND s=? AND id=? AND op=? AND expires>?')
      .run(n, s, id, op, Date.now()).changes
  )
    throw Error('expired')
  return n
}
function countLimit() {
  const counts = new Map<string, number>()
  setInterval(() => counts.clear(), min)
  return (key: string, max: number) => {
    if (counts.size >= 10000 && !counts.has(key)) return false
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    return count <= max
  }
}
const allow = countLimit()
async function route(request: Request) {
  const url = new URL(request.url)
  if (url.pathname === '/health') return new Response(null, { status: 204 })
  const [, id, action, extra] = url.pathname.split('/')
  if (
    extra !== undefined ||
    (!id && action !== undefined) ||
    action === '' ||
    !/^([a-z0-9-]{0,64})$/.test(id) ||
    !/^([a-z0-9-]{0,64})$/.test(action ?? '') ||
    request.headers.get('x-csbuddy') !== 'connections'
  )
    return deny()
  const method = request.method
  const client = request.headers.get('x-csbuddy-client') ?? ''
  const browser = request.headers.get('x-csbuddy-browser') === '1'
  const input = method === 'GET' || method === 'DELETE' ? '' : await request.text()
  const payload = input ? JSON.parse(input) : {}
  if (
    browser &&
    (method === 'PATCH' || (method === 'POST' && (!id || id === 'recover'))) &&
    !payload.feedOnly &&
    (!payload.packet || payload.url || payload.telegramChatId || payload.headers || payload.secret)
  )
    return deny(400)
  const raw =
    request.headers
      .get('cookie')
      ?.split(/; */)
      .find((v) => v.startsWith(cookie + '='))
      ?.slice(cookie.length + 1) ?? ''
  const s = box.mac('session', raw)
  const now = Date.now()
  const valid =
    browser &&
    raw &&
    db
      .query('UPDATE sessions SET last=? WHERE s=? AND last>? AND created>?')
      .run(now, s, now - 30 * min, now - 720 * min).changes
  if (browser && id === 'session' && !action && method === 'GET') {
    if (!allow(client, client ? 120 : 1200)) return deny(429)
    const secret = valid ? raw : token()
    const sid = box.mac('session', secret)
    if (!valid) db.run('INSERT INTO sessions VALUES(?,?,?)', [sid, now, now])
    return Response.json(
      {
        csrf: box.mac('csrf', sid),
        ids: db
          .query<{ id: string }, [string]>('SELECT id FROM grants WHERE s=?')
          .all(sid)
          .map((x) => x.id)
      },
      {
        headers: valid
          ? {}
          : {
              'Set-Cookie':
                cookie +
                '=' +
                secret +
                '; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200' +
                (origin.protocol === 'https:' ? '; Secure' : '')
            }
      }
    )
  }
  if (browser && (!valid || !equal(box.mac('csrf', s), request.headers.get('x-csrf') ?? '')))
    return deny(401)
  let auth = request.headers.get('authorization') ?? ''
  const row = browser
    ? db
        .query<{ cap: string; issued: number }, [string, string]>(
          'SELECT cap,issued FROM grants WHERE s=? AND id=?'
        )
        .get(s, id)
    : null
  const login = browser && method === 'GET' && !action && /^Bearer [0-9a-f]{64}$/.test(auth)
  if (browser && !login) auth = row ? box.decrypt<string>(id, 'grant', s, row.cap) : ''
  if (action === 'forget' && browser && method === 'POST') {
    db.run('DELETE FROM grants WHERE s=? AND id=?', [s, id])
    return Response.json({})
  }
  if (!allow(client, client ? 600 : 2400)) return deny(429)
  if (browser && action === 'pair-login' && method === 'POST') {
    const hashed = box.mac('pair', String(payload.code))
    const pair = db
      .query<{ cap: string }, [string, string, number]>(
        'DELETE FROM pairs WHERE hash=? AND id=? AND expires>? RETURNING cap'
      )
      .get(hashed, id, now)
    if (!pair) return deny()
    grant(s, id, box.decrypt(id, 'pair', hashed, pair.cap))
    return Response.json({})
  }
  const internal = (path: string, verb: string, rawBody: string) =>
    fetch(engine + path, signed('auth', path, { method: verb, input: rawBody, auth, client }))
  const factor = db
    .query<{ pub: string; backup: string }, [string]>('SELECT pub,backup FROM factors WHERE id=?')
    .get(id)
  const scoped = auth.startsWith('Bearer csb_api_')
  if (scoped) {
    const hash = box.mac('api', auth)
    const item = db
      .query<{ id: string; cap: string; scopes: string }, [string, number]>(
        'SELECT * FROM scoped WHERE hash=? AND expires>?'
      )
      .get(hash, now)
    const scope =
      method === 'GET' && !action
        ? 'read'
        : method === 'POST' && ['test', 'pause', 'resume'].includes(action)
          ? action
          : ''
    if (!item || item.id !== id || !scope || !JSON.parse(item.scopes).includes(scope)) return deny()
    auth = box.decrypt(id, 'api', hash, item.cap)
    db.run('UPDATE scoped SET used=? WHERE hash=?', [now, hash])
  }
  if (factor && browser && action === 'backup-login' && method === 'POST') {
    if (
      !allow('backup:' + id, 5) ||
      !equal(factor.backup, box.mac('backup', id, String(payload.code)))
    )
      return deny()
    auth = 'Bearer ' + String(payload.key)
    const result = await internal('/' + id + '/rotate', 'POST', '{}')
    if (!result.ok) return deny()
    const fresh = await result.json()
    revoke(id)
    db.run('DELETE FROM factors WHERE id=?', [id])
    grant(s, id, 'Bearer ' + fresh.token)
    event(id, 'Access recovered with backup code')
    return Response.json(fresh)
  }
  const sensitive =
    method === 'DELETE' ||
    method === 'PATCH' ||
    [
      'rotate',
      'webhook-recovery',
      'disable-feed',
      'rotate-feed',
      'pair',
      'revoke',
      'issue',
      'passkey-start',
      'passkey-remove'
    ].includes(action)
  if (
    factor &&
    !scoped &&
    !(action === 'unsubscribe' && method === 'POST') &&
    (login || sensitive || !row)
  ) {
    if (!browser || action === 'webhook-recovery') return deny()
    const cred = JSON.parse(factor.pub)
    const op = sha(JSON.stringify([method, url.pathname, input, sha(auth)]))
    const proof = request.headers.get('x-passkey')
    if (!proof) {
      const options = await generateAuthenticationOptions({
        rpID: origin.hostname,
        allowCredentials: [{ id: cred.id }],
        userVerification: 'required',
        timeout: 120000
      })
      challenge(s, id, op, options.challenge)
      return Response.json({ options }, { status: 428 })
    }
    const { n, response } = JSON.parse(Buffer.from(proof, 'base64').toString())
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: consume(s, id, op, n),
      expectedOrigin: origin.origin,
      expectedRPID: origin.hostname,
      credential: { ...cred, publicKey: Uint8Array.from(cred.publicKey) },
      requireUserVerification: true
    })
    if (!result.verified) return deny()
    cred.counter = result.authenticationInfo.newCounter
    if (
      !db
        .query('UPDATE factors SET pub=? WHERE id=? AND pub=?')
        .run(JSON.stringify(cred), id, factor.pub).changes
    )
      return deny()
  } else if (!factor && browser && row && sensitive && now - row.issued > 5 * min) {
    if (!equal(auth, 'Bearer ' + (request.headers.get('x-confirm') ?? '')))
      return Response.json({ confirm: true }, { status: 428 })
  }
  if (
    browser &&
    row &&
    method === 'POST' &&
    [
      'security',
      'revoke',
      'pair',
      'issue',
      'passkey-start',
      'passkey-finish',
      'passkey-remove'
    ].includes(action)
  ) {
    if (!(await internal('/' + id, 'GET', '')).ok) return deny()
    if (action === 'security')
      return Response.json({
        passkey: !!factor,
        sessions: db.query('SELECT issued FROM grants WHERE id=?').all(id),
        activity: db
          .query(
            'SELECT rowid AS sequence,kind,at FROM events WHERE id=? ORDER BY at DESC LIMIT 20'
          )
          .all(id)
      })
    if (action === 'pair') {
      const code = token(),
        hash = box.mac('pair', code)
      db.run('INSERT INTO pairs VALUES(?,?,?,?)', [
        hash,
        id,
        box.encrypt(id, 'pair', hash, auth),
        now + 5 * min
      ])
      event(id, 'Pairing code created')
      return Response.json({ code })
    }
    if (action === 'issue') {
      const scopes = payload.scopes
      if (
        !Array.isArray(scopes) ||
        !scopes.length ||
        !scopes.every((v) => ['read', 'test', 'pause', 'resume'].includes(v))
      )
        return deny()
      const key = 'csb_api_' + token(),
        hash = box.mac('api', 'Bearer ' + key)
      db.run('INSERT INTO scoped VALUES(?,?,?,?,?,NULL)', [
        hash,
        id,
        JSON.stringify(scopes),
        box.encrypt(id, 'api', hash, auth),
        now + 30 * 86400000
      ])
      event(id, 'API token issued')
      return Response.json({ key })
    }
    if (action === 'passkey-start' && !factor) {
      const options = await generateRegistrationOptions({
        rpName: 'CSBuddy',
        rpID: origin.hostname,
        userName: 'Connection ' + id,
        attestationType: 'none',
        authenticatorSelection: { userVerification: 'required' }
      })
      challenge(s, id, 'register', options.challenge)
      return Response.json(options)
    }
    if (action === 'passkey-finish' && !factor) {
      const result = await verifyRegistrationResponse({
        response: payload.response,
        expectedChallenge: consume(s, id, 'register', payload.n),
        expectedOrigin: origin.origin,
        expectedRPID: origin.hostname,
        requireUserVerification: true
      })
      if (!result.verified || !result.registrationInfo) return deny()
      if (!db.query('SELECT 1 FROM grants WHERE s=? AND id=? AND cap=?').get(s, id, row.cap))
        return deny()
      const cred = result.registrationInfo.credential
      const backup = token()
      const off = await internal('/' + id + '/secure', 'POST', '{}')
      if (!off.ok) return deny()
      db.transaction(() => {
        db.run('INSERT INTO factors VALUES(?,?,?)', [
          id,
          JSON.stringify({ ...cred, publicKey: [...cred.publicKey] }),
          box.mac('backup', id, backup)
        ])
        revoke(id)
        grant(s, id, auth)
        event(id, 'Passkey registered')
      })()
      return Response.json({ backup })
    }
    if (action === 'passkey-remove' || action === 'revoke') {
      if (action === 'passkey-remove') db.run('DELETE FROM factors WHERE id=?', [id])
      revoke(id)
      grant(s, id, auth)
      event(id, action === 'revoke' ? 'Other devices and API tokens revoked' : 'Passkey removed')
      return Response.json({})
    }
    return deny()
  }
  if (!action && url.pathname.endsWith('/') && id) return deny()
  if (
    action === 'secure' ||
    action === 'internal' ||
    id === 'internal' ||
    id === 'feeds' ||
    (factor && action === 'webhook-recovery')
  )
    return deny()
  const result = await internal(url.pathname, method, input)
  if (!result.ok) return result
  const data = await result.json()
  if (method === 'DELETE') {
    revoke(id)
    db.run('DELETE FROM factors WHERE id=?', [id])
    event(id, 'Deleted')
  }
  if (data.token) {
    const owner = data.id ?? id
    revoke(owner)
    if (browser) grant(s, owner, 'Bearer ' + data.token)
    event(
      owner,
      action === 'rotate'
        ? 'Management key rotated'
        : id === 'recover'
          ? 'Access recovered'
          : 'Connection created'
    )
  } else if (login && data.id === id) {
    grant(s, id, auth)
    event(id, 'Device authorized')
  }
  if (scoped && data.config) {
    delete data.feedToken
    delete data.host
  }
  return Response.json(data)
}
const server = Bun.serve({
  hostname: Bun.env.WEBHOOK_BIND ?? '127.0.0.1',
  port: 4321,
  maxRequestBodySize: 131072,
  async fetch(req) {
    try {
      return await route(req)
    } catch {
      return deny()
    }
  }
})
drainOnSignal(server, db)
