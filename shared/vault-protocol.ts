import { ed25519 } from '@noble/curves/ed25519.js'
import { createHash } from 'node:crypto'
import { z } from 'zod'

export const fingerprint = (s: string) => createHash('sha256').update(s).digest('hex')
export const hex = z.string().regex(/^[0-9a-f]{64}$/)
const sig = z.string().regex(/^[0-9a-f]{128}$/)
export const snapshot = z.strictObject({
  revision: z.int().positive(),
  previous: hex,
  device: hex,
  cert: sig,
  ciphertext: z
    .string()
    .max(2097152)
    .regex(/^[A-Za-z0-9_-]+$/),
  signature: sig
})
export type Snapshot = z.infer<typeof snapshot>
export function canonical(...fields: unknown[]) {
  return Buffer.from(JSON.stringify(['csbuddy-vault', 1, ...fields]))
}
export function validateSignature(pub: string, signature: string, message: Uint8Array) {
  if (
    !ed25519.verify(Buffer.from(signature, 'hex'), message, Buffer.from(pub, 'hex'), {
      zip215: false
    })
  )
    throw Error('Signature rejected')
}
export function content(id: string, s: Omit<Snapshot, 'signature'>) {
  return canonical(
    'snapshot',
    id,
    s.revision,
    s.previous,
    s.device,
    s.cert,
    fingerprint(s.ciphertext)
  )
}
export function verifySnapshot(id: string, data: unknown) {
  const record = snapshot.parse(data)
  validateSignature(id, record.cert, canonical('device', id, record.device))
  validateSignature(record.device, record.signature, content(id, record))
  return record
}
export function proof(id: string, method: string, nonce: string, revision: number, body: string) {
  return canonical('request', id, method, nonce, revision, fingerprint(body))
}
