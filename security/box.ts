import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual
} from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { relative, isAbsolute } from 'node:path'
import type { Database } from 'bun:sqlite'

export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
export function readKey(path: string, storage: string) {
  const part = relative(realpathSync(storage), realpathSync(path))
  if (!part.startsWith('..' + (process.platform === 'win32' ? '\\' : '/')) && !isAbsolute(part))
    throw Error('Keep secrets outside storage')
  const key = readFileSync(path)
  if (key.length !== 32) throw Error('Expected a 32-byte binary key')
  return key
}

function seal(k: Buffer, aad: string, plain: Buffer) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', k, iv)
  c.setAAD(Buffer.from(aad))
  const data = Buffer.concat([c.update(plain), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url')
}
function open(k: Buffer, aad: string, s: string) {
  const raw = Buffer.from(s, 'base64url')
  if (raw.length < 28 || raw.toString('base64url') !== s) throw Error('Invalid envelope')
  const c = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12))
  c.setAAD(Buffer.from(aad))
  c.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([c.update(raw.subarray(28)), c.final()])
}

// One wrapped key per owner. The purpose and primary key are supplied by the
// consuming query, never trusted from a serialised record.
export class Box {
  private readonly prefix: string
  private readonly indexKey: Buffer
  constructor(
    private db: Database,
    private kek: Buffer,
    domain: string,
    initialize: boolean
  ) {
    this.prefix = JSON.stringify(['csbuddy', 2, domain, Bun.env.CSBUDDY_REALM ?? 'default'])
    if (kek.length !== 32) throw Error('Invalid KEK')
    if (initialize) db.run('CREATE TABLE data_keys(owner TEXT PRIMARY KEY,wrapped TEXT NOT NULL)')
    this.indexKey = this.key('$index', initialize)
  }
  private key(owner: string, create: boolean) {
    const aad = this.prefix + JSON.stringify(['wrap', owner])
    const row = this.db
      .query<{ wrapped: string }, [string]>('SELECT wrapped FROM data_keys WHERE owner=?')
      .get(owner)
    if (row) return open(this.kek, aad, row.wrapped)
    if (!create) throw Error('Missing record key')
    const key = randomBytes(32)
    this.db.query('INSERT INTO data_keys VALUES (?,?)').run(owner, seal(this.kek, aad, key))
    return key
  }
  mac(purpose: string, ...data: string[]) {
    return createHmac('sha256', this.indexKey)
      .update(JSON.stringify([purpose, ...data]))
      .digest('hex')
  }
  encrypt(owner: string, kind: string, id: string, data: unknown) {
    const key = this.key(owner, true)
    try {
      return (
        'v2.' +
        seal(
          key,
          this.prefix + JSON.stringify([owner, kind, id]),
          Buffer.from(JSON.stringify(data))
        )
      )
    } finally {
      key.fill(0)
    }
  }
  decrypt<T>(owner: string, kind: string, id: string, value: string): T {
    if (!value.startsWith('v2.')) throw Error('Unsupported envelope')
    const key = this.key(owner, false)
    try {
      return JSON.parse(
        open(key, this.prefix + JSON.stringify([owner, kind, id]), value.slice(3)).toString()
      )
    } finally {
      key.fill(0)
    }
  }
  rewrap(next: Buffer) {
    if (next.length !== 32 || next.equals(this.kek)) throw Error('Use a new 32-byte KEK')
    this.db
      .transaction(() => {
        for (const { owner } of this.db
          .query<{ owner: string }, []>('SELECT owner FROM data_keys')
          .all()) {
          const key = this.key(owner, false)
          try {
            const aad = this.prefix + JSON.stringify(['wrap', owner])
            const wrapped = seal(next, aad, key)
            if (!open(next, aad, wrapped).equals(key)) throw Error('Rotation failed')
            this.db.query('UPDATE data_keys SET wrapped=? WHERE owner=?').run(wrapped, owner)
          } finally {
            key.fill(0)
          }
        }
      })
      .immediate()
    this.kek = next
  }
}
