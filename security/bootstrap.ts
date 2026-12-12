// Runs offline in the one-shot initializer. Never start either sender while migrating.
import { Database } from 'bun:sqlite'
import { createDecipheriv, createHmac } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  constants,
  unlinkSync,
  renameSync
} from 'node:fs'
import { credentialStore } from '../webhooks/credential-store'
import type { Config } from '../shared/connections'
import { provision } from './setup'
import { readKey } from './box'

// Keep rollback material outside both active service keys and SQLite volumes.
function archiveLegacyKey(root: string) {
  const input = root + '/legacy/key'
  if (!existsSync(input)) return
  const archive = root + '/keys-rollback/legacy'
  const original = readFileSync(input)
  if (original.length !== 32) throw Error('Invalid legacy key')
  if (!existsSync(archive))
    writeFileSync(archive, original, { mode: 0o600, flag: 'wx', flush: true })
  if (!original.equals(readFileSync(archive))) throw Error('Rollback key verification failed')
  original.fill(0)
  unlinkSync(input)
}
export function bootstrap(root: string) {
  const paths = [
    'auth',
    'config',
    'credentials',
    'keys-rollback',
    'keys-auth',
    'keys-engine',
    'keys-delivery',
    'legacy'
  ]
  for (const d of paths) mkdirSync(root + '/' + d, { recursive: true, mode: 0o700 })
  const old = root + '/legacy/connections.sqlite'
  const legacy = existsSync(old)
  const marker = root + '/config/ready'
  const files = ['config/connections.sqlite', 'credentials/destinations.sqlite', 'auth/auth.sqlite']
  if (existsSync(marker)) {
    if (!files.every((f) => existsSync(root + '/' + f)))
      throw Error('Missing service database. Restore a matching snapshot.')
    if (legacy && existsSync(root + '/keys-rollback/legacy')) archiveLegacyKey(root)
    return
  }
  if (files.some((f) => existsSync(root + '/' + f)))
    throw Error('Incomplete migration. Inspect staged volumes before retrying.')
  const stage = root + '/keys-engine/setup'
  const sets = {
    auth: ['auth', 'auth.pem'],
    engine: ['config', 'engine.pem', 'auth.pub'],
    delivery: ['credential', 'engine.pub', 'hpke']
  }
  if (!existsSync(stage)) {
    if (
      Object.entries(sets).some(([role, list]) =>
        list.some((f) => existsSync(root + '/keys-' + role + '/' + f))
      )
    )
      throw Error('Keys already provisioned for another database')
    provision(stage)
  }
  for (const [name, list] of Object.entries(sets))
    for (const f of list) {
      const file = root + '/keys-' + name + '/' + f
      if (!existsSync(file)) copyFileSync(stage + '/' + f, file, constants.COPYFILE_EXCL)
      if (!readFileSync(file).equals(readFileSync(stage + '/' + f)))
        throw Error('Key generation mismatch')
    }
  return legacy
}

async function migrate(root: string) {
  const legacy = bootstrap(root)
  if (legacy === undefined) return
  const staging = root + '/config/staging'
  mkdirSync(staging, { recursive: true, mode: 0o700 })
  delete Bun.env.DELIVERY_SERVICE
  Bun.env.WEBHOOK_STORAGE = staging
  Bun.env.CONFIG_KEY_FILE = root + '/keys-engine/config'
  const creds = root + '/credentials'
  const temporary = creds + '/staging'
  mkdirSync(temporary, { recursive: true, mode: 0o700 })
  for (const path of [
    staging + '/connections.sqlite',
    temporary + '/destinations.sqlite',
    root + '/auth/staging.sqlite'
  ]) {
    if (existsSync(path))
      throw Error('Previous staging data exists. Use clean staging directories.')
  }
  const { Box } = await import('./box')
  const auth = new Database(root + '/auth/staging.sqlite')
  new Box(auth, readKey(root + '/keys-auth/auth', root + '/auth'), 'auth', true)
  auth.close()
  const { db, box, encrypt, endpointIndex } = await import('../webhooks/store')
  await import('../webhooks/feeds')
  const delivery = credentialStore(temporary, readKey(root + '/keys-delivery/credential', creds))
  if (legacy) {
    const src = new Database(root + '/legacy/connections.sqlite', { create: false })
    const oldKey = readFileSync(root + '/legacy/key')
    if (
      oldKey.length !== 32 ||
      src.query<{ user_version: number }, []>('PRAGMA user_version').get()?.user_version !== 2
    )
      throw Error('Unsupported legacy volume')
    function decode<T>(s: string): T {
      const raw = Buffer.from(s, 'base64')
      const c = createDecipheriv('aes-256-gcm', oldKey, raw.subarray(0, 12))
      c.setAuthTag(raw.subarray(12, 28))
      return JSON.parse(Buffer.concat([c.update(raw.subarray(28)), c.final()]).toString())
    }
    function copy(table: string, convert: (row: Record<string, string>) => void) {
      const cols = db
        .query<{ name: string }, []>('PRAGMA table_info(' + table + ')')
        .all()
        .map((c) => c.name)
      const insert = db.query(
        'INSERT OR REPLACE INTO ' + table + ' VALUES(' + cols.map(() => '?').join(',') + ')'
      )
      for (const row of src.query<Record<string, string>, []>('SELECT * FROM ' + table).iterate()) {
        convert(row)
        insert.run(...cols.map((c) => row[c] ?? null))
      }
      const count = (d: Database) =>
        d.query<{ n: number }, []>('SELECT count(*) n FROM ' + table).get()?.n
      if (count(db) !== count(src)) throw Error('Migration row mismatch: ' + table)
    }
    const revision = () =>
      src.query<{ data_version: number }, []>('PRAGMA data_version').get()!.data_version
    const before = revision()
    src
      .transaction(() =>
        db.transaction(() => {
          copy('connections', (r) => {
            const c = decode<Config>(r.config)
            const safe = c.feedOnly ? c : delivery.save(r.id, c, false)
            r.config = encrypt(r.id, safe)
            box.decrypt(r.id, 'config', r.id, r.config)
            if (!c.feedOnly && delivery.load(safe.secret).fields.url !== c.url)
              throw Error('Credential migration failed')
            r.hash = box.mac('access', r.id, r.hash)
            if (!c.feedOnly) r.endpoint = endpointIndex(safe.url)
            r.old_stop = box.mac(
              'legacy-stop',
              r.id,
              createHmac('sha256', oldKey)
                .update('unsubscribe:' + r.id + ':' + r.epoch)
                .digest('hex')
            )
            r.recovery_enabled = '0'
            delete r.recovery_hash
            delete r.recovery_until
            delete r.challenge
            r.expires = '0'
          })
          copy('personal_feeds', (r) => {
            const token = decode<string>(r.secret)
            r.secret = box.encrypt(r.connection, 'feed', r.connection, token)
            r.digest = box.mac('feed-digest', r.digest)
          })
          copy('items', (r) => {
            r.url = box.mac('item', r.connection, r.url)
            if (r.article)
              r.article = box.encrypt(r.connection, 'article', r.url, JSON.parse(r.article))
          })
          copy('deliveries', (r) => {
            if (r.status === 'success') delete r.body
            if (r.body) r.body = box.encrypt(r.connection, 'delivery', r.id, decode(r.body))
          })
          for (const table of ['wakeups', 'progress', 'delivery_metrics']) copy(table, () => {})
        })()
      )
      .immediate()
    if (before !== revision()) throw Error('Source changed during migration')
    src.close()
    oldKey.fill(0)
  }
  for (const d of [db, delivery.db]) {
    if (
      d.query<{ integrity_check: string }, []>('PRAGMA integrity_check').get()?.integrity_check !==
        'ok' ||
      d.query('PRAGMA foreign_key_check').get()
    )
      throw Error('Database verification failed')
    d.run('PRAGMA wal_checkpoint(TRUNCATE)')
    d.close()
  }
  renameSync(staging + '/connections.sqlite', root + '/config/connections.sqlite')
  renameSync(temporary + '/destinations.sqlite', creds + '/destinations.sqlite')
  renameSync(root + '/auth/staging.sqlite', root + '/auth/auth.sqlite')
  // No retained copy of other domains' keys in the engine volume.
  const { rmSync } = await import('node:fs')
  rmSync(root + '/keys-engine/setup', { recursive: true })
  writeFileSync(root + '/config/ready', '3', { flag: 'wx', mode: 0o600 })
  if (legacy) archiveLegacyKey(root)
  console.log(
    legacy
      ? 'Verified legacy migration. Keep the offline source protected for rollback.'
      : 'Initialized Connections storage.'
  )
}
if (import.meta.main) await migrate(Bun.env.BOOTSTRAP_ROOT ?? '/srv')
