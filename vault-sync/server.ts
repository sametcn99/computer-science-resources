import { drainOnSignal } from '../webhooks/shutdown'
import { Database } from 'bun:sqlite'
import {
  hex,
  verifySnapshot,
  proof,
  validateSignature,
  canonical,
  fingerprint
} from '../shared/vault-protocol'

export function vaultService(file: string) {
  const db = new Database(file)
  db.run(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS vaults(id TEXT PRIMARY KEY,revision INTEGER,hash TEXT,data TEXT,updated INTEGER);
 CREATE TABLE IF NOT EXISTS challenges(n TEXT PRIMARY KEY,id TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS leases(id TEXT PRIMARY KEY,device TEXT,expires INTEGER);`)
  const counts = new Map<string, number>()
  let reset = 0
  function limit(k: string, max: number) {
    if (Date.now() > reset) {
      counts.clear()
      reset = Date.now() + 60000
    }
    if (counts.size >= 10000 && !counts.has(k)) return false
    const n = 1 + (counts.get(k) ?? 0)
    counts.set(k, n)
    return n <= max
  }
  const fail = (status: number) => new Response(null, { status })
  async function handle(req: Request) {
    const path = new URL(req.url).pathname
    if (path === '/health') return fail(204)
    const match = /^\/api\/v2\/vaults\/([0-9a-f]{64})(\/challenge|\/lease)?$/.exec(path)
    if (!match) return fail(404)
    const [, id, op] = match
    const method = req.method
    const client = req.headers.get('x-client') ?? 'direct'
    if (!limit(client, 240) || !limit('global', 2400)) return fail(429)
    if (op === '/challenge' && method === 'POST') {
      const nonce = crypto.randomUUID()
      db.run('DELETE FROM challenges WHERE expires<=?', [Date.now()])
      db.run('INSERT INTO challenges VALUES(?,?,?)', [nonce, id, Date.now() + 120000])
      return Response.json({ nonce })
    }
    const body = await req.text()
    if (Buffer.byteLength(body) > 2100000) return fail(413)
    try {
      const nonce = req.headers.get('x-nonce') ?? ''
      if (
        !db
          .query('DELETE FROM challenges WHERE n=? AND id=? AND expires>?')
          .run(nonce, id, Date.now()).changes
      )
        return fail(401)
      const device = hex.parse(req.headers.get('x-device'))
      const revision = Number(req.headers.get('if-match'))
      if (!Number.isSafeInteger(revision) || revision < 0) return fail(400)
      validateSignature(id, req.headers.get('x-cert') ?? '', canonical('device', id, device))
      validateSignature(
        device,
        req.headers.get('x-signature') ?? '',
        proof(id, method + path, nonce, revision, body)
      )
      const old = db
        .query<{ revision: number; data: string; hash: string }, [string]>(
          'SELECT * FROM vaults WHERE id=?'
        )
        .get(id)
      if (op === '/lease' && method === 'POST') {
        if (!old || revision !== old.revision) return fail(409)
        const lease = db
          .query(
            'INSERT INTO leases VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET device=excluded.device,expires=excluded.expires WHERE device=excluded.device OR expires<=?'
          )
          .run(id, device, Date.now() + 90000, Date.now())
        return fail(lease.changes ? 204 : 409)
      }
      if (op) return fail(405)
      if (method === 'GET')
        return old
          ? new Response(old.data, {
              headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
            })
          : fail(404)
      if (revision !== (old?.revision ?? 0)) return fail(409)
      if (method === 'DELETE' && old) {
        db.run('DELETE FROM vaults WHERE id=?', [id])
        db.run('DELETE FROM leases WHERE id=?', [id])
        return fail(204)
      }
      if (method !== 'PUT') return fail(405)
      if (!limit('vault:' + id, 30) || (!old && !limit('new:' + client, 4))) return fail(429)
      const data = verifySnapshot(id, JSON.parse(body))
      if (
        data.device !== device ||
        data.revision !== revision + 1 ||
        data.previous !== (old?.hash ?? '0'.repeat(64))
      )
        return fail(409)
      const json = JSON.stringify(data)
      db.run('INSERT OR REPLACE INTO vaults VALUES(?,?,?,?,?)', [
        id,
        data.revision,
        fingerprint(json),
        json,
        Date.now()
      ])
      return fail(204)
    } catch {
      return fail(403)
    }
  }
  return { db, handle }
}
if (import.meta.main) {
  const { handle, db } = vaultService(Bun.env.VAULT_DB ?? '/vaults/vaults.sqlite')
  const server = Bun.serve({
    hostname: Bun.env.WEBHOOK_BIND ?? '127.0.0.1',
    port: 4322,
    maxRequestBodySize: 2100000,
    fetch: handle,
    error: () => new Response(null, { status: 400 })
  })
  drainOnSignal(server, db)
}
