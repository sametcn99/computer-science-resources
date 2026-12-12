import { Database } from 'bun:sqlite'
import { randomBytes, createCipheriv, createHmac } from 'node:crypto'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { initial } from '../shared/connections'
import { pack, unpack, suite } from '../shared/transport'
import { Box, sha, readKey } from '../security/box'
import { once } from '../security/service'
import { credentialStore } from '../webhooks/credential-store'
import { Device } from '../connections/vault'
import { vaultService } from '../vault-sync/server'
const test = mkdtempSync(tmpdir() + '/csbuddy-security-')
try {
  const db = new Database(':memory:')
  const first = randomBytes(32),
    next = randomBytes(32)
  const box = new Box(db, first, 'auth', true)
  const text = 'sensitive-' + crypto.randomUUID()
  const value = box.encrypt('a', 'grant', 's', text)
  assert.notEqual(box.encrypt('a', 'grant', 's', text), value)
  assert.throws(() => box.decrypt('a', 'grant', 's', value.slice(0, -2) + '!!'))
  assert.throws(() => box.decrypt('a', 'session', 's', value))
  assert.throws(() => box.decrypt('a', 'grant', 'b', value))
  box.encrypt('b', 'grant', 's', '')
  assert.throws(() => box.decrypt('b', 'grant', 's', value))
  assert.throws(() => new Box(db, first, 'config', false))
  box.rewrap(next)
  assert.throws(() => new Box(db, first, 'auth', false))
  assert.equal(new Box(db, next, 'auth', false).decrypt('a', 'grant', 's', value), text)
  const pair = await suite.kem.generateKeyPair()
  const packet = await pack(
    Buffer.from(await suite.kem.serializePublicKey(pair.publicKey)).toString('base64'),
    'new',
    { url: text }
  )
  assert(!JSON.stringify(packet).includes(text))
  await assert.rejects(unpack(pair, 'other', packet))
  const open = await unpack(pair, 'new', packet)
  assert.equal(open.fields.url, text)
  once(db, open.nonce, open.expires)
  assert.throws(() => once(db, open.nonce, open.expires))
  assert.throws(() => once(db, crypto.randomUUID(), Date.now() - 1))
  db.close()

  const legacy = test + '/legacy'
  mkdirSync(legacy)
  const key = randomBytes(32)
  writeFileSync(legacy + '/key', key)
  assert.throws(() => readKey(legacy + '/key', legacy))
  const old = new Database(legacy + '/connections.sqlite')
  old.run(`PRAGMA user_version=2; PRAGMA journal_mode=WAL;
 CREATE TABLE connections(id,config,hash,status,epoch,cursor,endpoint);
 CREATE TABLE items(connection,url,article,created);
 CREATE TABLE deliveries(id,connection,body,status,created,due,attempts,code,duration,attempted);
 CREATE TABLE progress(id,sequence,after_id);
 CREATE TABLE wakeups(connection,due);
 CREATE TABLE delivery_metrics(bucket,provider,attempts,errors,retries,duration);
 CREATE TABLE personal_feeds(connection,digest,secret,updated);
 INSERT INTO progress VALUES(1,23,'');`)
  function encode(data: unknown) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', key, iv)
    const raw = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), raw]).toString('base64')
  }
  const id = crypto.randomUUID(),
    token = randomBytes(32).toString('hex')
  const config = {
    ...initial,
    name: text,
    url: 'https://example.org/' + text,
    headers: JSON.stringify({ 'X-Key': text }),
    secret: text
  }
  old.run('INSERT INTO connections VALUES(?,?,?,?,?,?,?)', [
    id,
    encode(config),
    sha('Bearer ' + token),
    'active',
    'epoch',
    23,
    'old'
  ])
  old.run('INSERT INTO personal_feeds VALUES(?,?,?,?)', [id, sha(token), encode(token), 1])
  old.run('INSERT INTO items VALUES(?,?,?,1)', [id, config.url, JSON.stringify({ title: text })])
  old.run("INSERT INTO deliveries VALUES('d',?,?,'pending',1,1,0,0,0,NULL)", [id, encode(text)])
  old.close()
  for (let i = 0; i < 2; i++) {
    const job = Bun.spawn(['bun', 'security/bootstrap.ts'], {
      env: { ...process.env, BOOTSTRAP_ROOT: test, CSBUDDY_STORAGE: test },
      stderr: 'inherit'
    })
    assert.equal(await job.exited, 0)
  }
  assert(!existsSync(legacy + '/key'))
  assert(readFileSync(test + '/keys-rollback/legacy').equals(key))
  for (const file of [
    'config/connections.sqlite',
    'credentials/destinations.sqlite',
    'auth/auth.sqlite'
  ]) {
    const bytes = readFileSync(test + '/' + file)
    for (const secret of [text, token, key]) assert(!bytes.includes(secret))
  }
  const migrated = new Database(test + '/config/connections.sqlite')
  const engine = new Box(migrated, readFileSync(test + '/keys-engine/config'), 'config', false)
  const row = migrated
    .query<{ config: string; hash: string; old_stop: string; recovery_enabled: number }, []>(
      'SELECT * FROM connections'
    )
    .get()!
  assert.equal(row.recovery_enabled, 0)
  assert.equal(row.hash, engine.mac('access', id, sha('Bearer ' + token)))
  assert.equal(
    row.old_stop,
    engine.mac(
      'legacy-stop',
      id,
      createHmac('sha256', key)
        .update('unsubscribe:' + id + ':epoch')
        .digest('hex')
    )
  )
  const safe = engine.decrypt<typeof config>(id, 'config', id, row.config)
  assert(!safe.url.includes(text) && !safe.headers.includes(text) && safe.secret !== text)
  const credentials = credentialStore(
    test + '/credentials',
    readFileSync(test + '/keys-delivery/credential')
  )
  assert.equal(credentials.load(safe.secret).fields.url, config.url)
  const feed = migrated
    .query<{ secret: string; digest: string }, []>('SELECT * FROM personal_feeds')
    .get()!
  assert.equal(engine.decrypt(id, 'feed', id, feed.secret), token)
  assert.equal(feed.digest, engine.mac('feed-digest', sha(token)))
  const delivery = migrated.query<{ body: string }, []>('SELECT body FROM deliveries').get()!
  assert.equal(engine.decrypt(id, 'delivery', 'd', delivery.body), text)
  credentials.db.close()
  migrated.close()

  const root = randomBytes(32),
    one = new Device(root, randomBytes(32)),
    two = new Device(root, randomBytes(32))
  const vault = vaultService(':memory:')
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: vault.handle })
  try {
    const origin = server.url.origin
    const s = one.snapshot({ text }, 1, '0'.repeat(64))
    assert(!JSON.stringify(s).includes(text))
    assert.equal((await one.request(origin, 'PUT', 0, s)).status, 204)
    assert.equal((await one.request(origin, 'PUT', 0, s)).status, 409)
    const remote = await (await two.request(origin, 'GET', 0)).json()
    assert.deepEqual(two.read(remote, 0, '0'.repeat(64)), { text })
    assert.throws(() => one.read({ ...s, ciphertext: s.ciphertext + 'A' }, 0, '0'.repeat(64)))
    assert.throws(() => one.read(s, 2, sha('later')))
    assert.throws(() => new Device(randomBytes(32), randomBytes(32)).read(s, 0, '0'.repeat(64)))
    assert.equal((await one.request(origin, 'POST', 1)).status, 204)
    assert.equal((await two.request(origin, 'POST', 1)).status, 409)
    assert.equal((await one.request(origin, 'DELETE', 1)).status, 204)
    assert.equal((await one.request(origin, 'GET', 1)).status, 404)
  } finally {
    server.stop(true)
    vault.db.close()
  }
  console.log(
    'Verified envelope isolation, key rotation, transport, legacy migration, signed vault sync and exclusive leases.'
  )
} finally {
  rmSync(test, { recursive: true, force: true })
}
