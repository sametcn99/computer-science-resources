import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  realpathSync
} from 'node:fs'
import { homedir } from 'node:os'
import { resolve, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { privateKey } from '../webhooks/local-key'
import { equal } from '../security/box'
import { fingerprint, type Snapshot } from '../shared/vault-protocol'
import { Device, derive } from './vault'
import { getKey } from './keys'
import { schema } from '../shared/connection-schema'
import type { Config } from '../shared/connections'
import { assets } from './assets'

const [, , command = 'serve', keyPath] = process.argv
if (
  !['serve', 'init', 'keychain', 'protect', 'export', 'restore', 'erase-sync', 'rekey'].includes(
    command
  )
)
  throw Error('Unknown command')
const file = resolve(keyPath ?? Bun.env.PRIVATE_KEY_FILE ?? join(homedir(), '.csbuddy-recovery'))
const root = resolve(Bun.env.PRIVATE_STORAGE ?? join(homedir(), '.csbuddy-private'))
mkdirSync(root, { recursive: true, mode: 0o700 })
if (
  file.startsWith(root + '/') ||
  (existsSync(file) && realpathSync(file).startsWith(realpathSync(root) + '/'))
)
  throw Error('Keep the recovery key outside the state directory')
const key = await getKey(file, command)
if (!key) {
  console.log('Private key setup complete. Keep a separate offline recovery copy.')
  process.exit(0)
}
const origin = new URL(Bun.env.PRIVATE_ORIGIN ?? 'https://csbuddy.dev')
if (origin.protocol !== 'https:' && origin.hostname !== '127.0.0.1')
  throw Error('Use an HTTPS origin')
const data = root + '/state'
mkdirSync(data, { recursive: true, mode: 0o700 })
const devicePath = root + '/identity'
if (!existsSync(devicePath)) writeFileSync(devicePath, randomBytes(32), { flag: 'wx', mode: 0o600 })
const device = new Device(key, derive(key, 'signing:' + readFileSync(devicePath).toString('hex')))
privateKey.key = derive(key, 'local-storage')
key.fill(0)
delete Bun.env.CSBUDDY_DEMO
Bun.env.PRIVATE_RUNTIME = '1'
delete Bun.env.DELIVERY_SERVICE
Bun.env.WEBHOOK_STORAGE = data
Bun.env.CSBUDDY_STORAGE = root
Bun.env.NEXT_PUBLIC_SITE_URL = 'http://127.0.0.1:4326'
const { publicFeed } = await import('./public-feed')
const feed = publicFeed(root, origin.origin)
const { db, box, encrypt, decrypt, indexConnection, latest, tick, cleanup, management } =
  await import('../webhooks/store')
const { readFeed, feedToken, rotateFeed } = await import('../webhooks/feeds')
const { handle } = await import('../webhooks/main')
function list() {
  return db
    .query<{ id: string; config: string; status: string }, []>(
      'SELECT id,config,status FROM connections ORDER BY id'
    )
    .all()
    .map((r) => ({ ...r, config: decrypt(r.id, r.config), feedToken: feedToken(r.id) }))
}
type Backup = { config: Config; id: string; status: string; feedToken: string | null }[]
const metaPath = root + '/sync.json'
let state: { revision: number; hash: string; local?: string } = existsSync(metaPath)
  ? JSON.parse(readFileSync(metaPath, 'utf8'))
  : { revision: 0, hash: '0'.repeat(64) }
function localHash() {
  return box.mac('private-state', JSON.stringify(list()))
}
function advance(record: Snapshot, local = localHash()) {
  state = { local, revision: record.revision, hash: fingerprint(JSON.stringify(record)) }
  writeFileSync(metaPath + '.next', JSON.stringify(state), { mode: 0o600 })
  renameSync(metaPath + '.next', metaPath)
}
function snapshot() {
  return device.snapshot(list(), state.revision + 1, state.hash)
}
function restore(record: Snapshot, offline = false) {
  const existing = list()
  if (existing.length && (offline || !state.revision || state.local !== localHash()))
    throw Error('Restore into an empty profile to avoid overwriting local data')
  const rows = device.read<Backup>(
    record,
    offline ? 0 : state.revision,
    offline ? '0'.repeat(64) : state.hash
  )
  db.transaction(() => {
    const incoming = new Set(rows.map((r) => r.id))
    for (const old of existing)
      if (!incoming.has(old.id)) db.run('DELETE FROM connections WHERE id=?', [old.id])
    for (const r of rows) {
      const c = schema.parse(r.config)
      if (!/^[a-f0-9-]{36}$/.test(r.id)) throw Error('Invalid connection ID')
      const previous = existing.find((old) => old.id === r.id)
      if (previous && JSON.stringify(previous.config) === JSON.stringify(c)) {
        // Never activate a destination that has not been verified on this device.
        if (previous.status !== 'pending' && ['paused', 'active'].includes(r.status)) {
          db.run('UPDATE connections SET status=? WHERE id=?', [r.status, r.id])
        }
        if (!r.feedToken && !c.feedOnly)
          db.run('DELETE FROM personal_feeds WHERE connection=?', [r.id])
        else if (!previous.feedToken) rotateFeed(r.id)
        continue
      }
      if (previous) db.run('DELETE FROM connections WHERE id=?', [r.id])
      db.run(
        'INSERT INTO connections(id,config,status,epoch,cursor,delete_at,expires,hash) VALUES (?,?,?,?,?,?,0,?)',
        [
          r.id,
          encrypt(r.id, c),
          c.feedOnly ? (r.status === 'paused' ? 'paused' : 'active') : 'pending',
          crypto.randomUUID(),
          latest(),
          c.feedOnly ? null : Date.now() + 86400000,
          management(r.id, 'Bearer ' + sessionId(r.id))
        ]
      )
      indexConnection(r.id, c)
      if (r.feedToken || c.feedOnly) rotateFeed(r.id)
    }
  })()
  if (!offline) advance(record)
}
if (command === 'erase-sync') {
  if (!state.revision || !(await device.request(origin.origin, 'DELETE', state.revision)).ok)
    throw Error('No matching remote revision')
  console.log('Remote snapshot removed. Keep sync disabled on all devices.')
  process.exit(0)
}
if (command === 'rekey') {
  if (!process.argv[4] || !process.argv[5]) throw Error('Supply a new key path and backup path')
  const replacement = await getKey(resolve(process.argv[4]), 'serve')
  if (!replacement) throw Error('New key required')
  const target = new Device(replacement, randomBytes(32))
  if (target.id === device.id) throw Error('Use a different recovery key')
  writeFileSync(process.argv[5], JSON.stringify(target.snapshot(list(), 1, '0'.repeat(64))), {
    flag: 'wx',
    mode: 0o600
  })
  process.exit(0)
}
if (command === 'export') {
  writeFileSync(process.argv[4], JSON.stringify(snapshot()), { flag: 'wx', mode: 0o600 })
  process.exit(0)
}
if (command === 'restore') {
  restore(JSON.parse(readFileSync(process.argv[4], 'utf8')), true)
  process.exit(0)
}
const sync = Bun.env.PRIVATE_SYNC === '1'
let lease = 0
let syncMessage = sync ? 'Waiting for sync' : 'Local only'
let busy = false
async function synchronize() {
  if (!sync || busy) return
  busy = true
  try {
    const fetched = await device.request(origin.origin, 'GET', state.revision)
    if (fetched.ok) {
      const remote = await fetched.json()
      const rows = device.read<Backup>(remote, state.revision, state.hash)
      if (remote.revision > state.revision) {
        if ((!state.revision && !list().length) || state.local === localHash()) restore(remote)
        else if (JSON.stringify(rows) === JSON.stringify(list())) advance(remote)
        else throw Error('Conflict')
      }
    } else if (fetched.status !== 404 || state.revision) throw Error('Sync failed')
    if (!state.revision || state.local !== localHash()) {
      const record = snapshot()
      const before = localHash()
      const sent = await device.request(origin.origin, 'PUT', state.revision, record)
      if (!sent.ok) throw Error('Conflict')
      advance(record, before)
    }
    const reply = await device.request(origin.origin, 'POST', state.revision)
    lease = reply.ok && state.local === localHash() ? Date.now() + 60000 : 0
    syncMessage = reply.ok ? 'Encrypted sync active' : 'Another delivery device is active'
  } catch {
    lease = 0
    syncMessage = 'Sync unavailable or conflicting revision. Deliveries paused.'
  } finally {
    busy = false
  }
}

const access = randomBytes(32).toString('hex')
writeFileSync(root + '/access', access, { mode: 0o600 })
function sessionId(id: string) {
  return box.mac('local', id)
}
async function manage(request: Request) {
  const url = new URL(request.url)
  if (request.headers.get('host') !== '127.0.0.1:4325') return new Response(null, { status: 403 })
  const asset = assets[url.pathname]
  if (request.method === 'GET' && asset && Object.hasOwn(assets, url.pathname))
    return new Response(asset.body, {
      headers: {
        'Content-Type': asset.type,
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'",
        'Referrer-Policy': 'no-referrer'
      }
    })
  if (
    request.method !== 'POST' ||
    request.headers.get('origin') !== 'http://127.0.0.1:4325' ||
    !equal(request.headers.get('authorization') ?? '', 'Bearer ' + access)
  )
    return new Response(null, { status: 403 })
  if (url.pathname !== '/local') return new Response(null, { status: 404 })
  const { id = '', action = '', body = {} } = await request.json()
  if (action === 'ranking' && (body.period === '24h' || body.period === '7d'))
    return Response.json(await feed.ranking(body.period))
  if (action === 'list')
    return Response.json({
      syncMessage,
      posts: feed.posts(),
      items: list().map((r) => ({
        ...r,
        config: { ...r.config, url: '', headers: '', secret: '' }
      }))
    })
  if (action === 'stop') {
    setTimeout(() => process.exit(0), 100)
    return Response.json({})
  }
  if (
    !/^(?:[a-f0-9-]{36})?$/.test(id) ||
    !['', 'pause', 'resume', 'verify', 'test', 'delete', 'rotate-feed', 'disable-feed'].includes(
      action
    )
  )
    return new Response(null, { status: 400 })
  const method = action === 'delete' ? 'DELETE' : id && !action ? 'PATCH' : 'POST'
  const target = 'http://localhost/' + id + (action && method !== 'DELETE' ? '/' + action : '')
  const result = await handle(
    new Request(target, {
      method,
      headers: { 'x-csbuddy': 'connections', authorization: 'Bearer ' + sessionId(id) },
      body: method === 'DELETE' ? undefined : JSON.stringify(body)
    })
  )
  if (!result.ok) return result
  const created = await result.json()
  const owner = id || created.id
  if (owner && method !== 'DELETE')
    db.run('UPDATE connections SET hash=? WHERE id=?', [
      management(owner, 'Bearer ' + sessionId(owner)),
      owner
    ])
  if (body.mostRead === '24h' || body.mostRead === '7d')
    void feed.ranking(body.mostRead).catch(() => console.error('Most Read unavailable'))
  if (sync) {
    lease = 0
    void synchronize()
  }
  return Response.json({ id: owner })
}
for (const { id } of list())
  db.run('UPDATE connections SET hash=? WHERE id=?', [
    management(id, 'Bearer ' + sessionId(id)),
    id
  ])
const hostname = Bun.env.PRIVATE_CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1'
Bun.serve({
  hostname,
  port: 4325,
  maxRequestBodySize: 131072,
  fetch: manage,
  error: () => new Response(null, { status: 400 })
})
Bun.serve({
  hostname,
  port: 4326,
  fetch(req) {
    if (req.headers.get('host') !== '127.0.0.1:4326') return new Response(null, { status: 403 })
    const match = /^\/feeds\/([a-f0-9]{64}\.(?:json|atom|xml))$/.exec(new URL(req.url).pathname)
    return match && req.method === 'GET'
      ? readFeed(match[1], req.headers.get('if-none-match'))
      : new Response(null, { status: 404 })
  }
})
console.log('Private Connections · http://127.0.0.1:4325 · local session file: ' + root + '/access')
function refresh() {
  void feed.refresh().catch(() => console.error('RSS unavailable'))
  const periods = new Set(
    list()
      .filter((r) => r.status === 'active')
      .map((r) => r.config.mostRead)
  )
  for (const period of periods)
    if (period) void feed.ranking(period).catch(() => console.error('Most Read unavailable'))
}
refresh()
setInterval(refresh, 60000)
setInterval(() => cleanup(), 60000)
void synchronize()
setInterval(() => void synchronize(), 30000)
while (true) {
  try {
    if (!sync || Date.now() < lease) await tick()
  } catch {
    console.error('Delivery unavailable')
  }
  await Bun.sleep(1500)
}
