import { readFileSync } from 'node:fs'
import { sign, verify } from 'node:crypto'
import type { Database } from 'bun:sqlite'
const secrets = Bun.env.SERVICE_KEYS ?? '/keys'
export function signed(sender: string, path: string, content: unknown) {
  const body = JSON.stringify({
    path,
    expires: Date.now() + 30000,
    nonce: crypto.randomUUID(),
    content
  })
  return {
    method: 'POST',
    redirect: 'error' as const,
    body,
    signal: AbortSignal.timeout(22000),
    headers: {
      'x-operation': sign(
        null,
        Buffer.from(body),
        readFileSync(secrets + '/' + sender + '.pem')
      ).toString('base64')
    }
  }
}
export function once(db: Database, id: string, expires: number) {
  if (
    !Number.isSafeInteger(expires) ||
    expires <= Date.now() ||
    expires > Date.now() + 150000 ||
    typeof id !== 'string' ||
    id.length !== 36
  )
    throw Error('Expiry')
  db.run('CREATE TABLE IF NOT EXISTS replay(id TEXT PRIMARY KEY,expires INTEGER)')
  db.run('DELETE FROM replay WHERE expires<=?', [Date.now()])
  if (!db.query('INSERT OR IGNORE INTO replay VALUES(?,?)').run(id, expires).changes)
    throw Error('Duplicate operation')
}
export async function authorized(db: Database, sender: string, req: Request) {
  const body = Buffer.from(await req.arrayBuffer())
  if (
    !verify(
      null,
      body,
      readFileSync(secrets + '/' + sender + '.pub'),
      Buffer.from(req.headers.get('x-operation') ?? '', 'base64')
    )
  )
    throw Error('Invalid service')
  const data = JSON.parse(body.toString())
  if (data.path !== new URL(req.url).pathname) throw Error('Invalid scope')
  once(db, data.nonce, data.expires)
  return data.content
}
