import { Database } from 'bun:sqlite'
import { existsSync, mkdirSync } from 'node:fs'
import { Box } from '../security/box'

import type { Config } from '../shared/connections'

export function credentialStore(directory: string, key: Buffer) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const file = directory + '/destinations.sqlite'
  const fresh = !existsSync(file)
  if (fresh && Bun.env.CREDENTIAL_STORAGE_REQUIRED === '1')
    throw Error('Missing destination database')
  const db = new Database(file)
  const box = new Box(db, key, 'credential', fresh)
  db.run(`PRAGMA secure_delete=ON; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS targets(id TEXT PRIMARY KEY,owner TEXT, encrypted TEXT, expires INTEGER);
 CREATE INDEX IF NOT EXISTS expiry ON targets(expires);
 CREATE TRIGGER IF NOT EXISTS forget AFTER DELETE ON targets BEGIN DELETE FROM data_keys WHERE owner=OLD.id; END;`)
  type Fields = Pick<
    Config,
    'url' | 'headers' | 'secret' | 'telegramChatId' | 'provider' | 'method'
  >
  function load(id: string) {
    const row = db
      .query<{ owner: string; encrypted: string }, [string]>(
        'SELECT owner,encrypted FROM targets WHERE id=?'
      )
      .get(id)
    if (!row) throw Error('Revoked')
    return { owner: row.owner, fields: box.decrypt<Fields>(id, 'target', row.owner, row.encrypted) }
  }
  function endpoint(url: string) {
    const parsed = new URL(url)
    return parsed.origin + '/' + box.mac('target', parsed.href)
  }
  function save(owner: string, c: Config, temporary = true) {
    const { url, headers, secret, telegramChatId, provider, method } = c
    const fields = { url, headers, secret, telegramChatId, provider, method }
    const ref = box.mac('ref', owner, crypto.randomUUID())
    db.transaction(() => {
      db.query('INSERT INTO targets VALUES(?,?,?,?)').run(
        ref,
        owner,
        box.encrypt(ref, 'target', owner, fields),
        temporary ? Date.now() + 900000 : null
      )
    })()
    return {
      ...c,
      url: endpoint(url),
      headers: box.mac('headers', headers, secret),
      secret: ref,
      telegramChatId: telegramChatId
        ? '-' +
          String(
            Number.parseInt(box.mac('chat', telegramChatId.toLowerCase()).slice(0, 12), 16) + 1
          )
        : ''
    }
  }
  return { db, box, load, save, endpoint }
}
