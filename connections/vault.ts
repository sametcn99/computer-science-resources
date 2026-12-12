import { hkdfSync, randomBytes } from 'node:crypto'
import { ed25519 } from '@noble/curves/ed25519.js'
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import {
  canonical,
  proof,
  verifySnapshot,
  content,
  fingerprint,
  type Snapshot
} from '../shared/vault-protocol'

const hex = (buf: Uint8Array) => Buffer.from(buf).toString('hex')
export const derive = (root: Buffer, label: string) =>
  Buffer.from(hkdfSync('sha256', root, 'csbuddy-private:v1', label, 32))
export function seal(key: Buffer, data: unknown, context: Buffer) {
  const nonce = randomBytes(24)
  const json = Buffer.from(JSON.stringify(data))
  const size = Math.ceil((json.length + 4) / 4096) * 4096
  const plain = Buffer.alloc(size)
  plain.writeUInt32BE(json.length)
  json.copy(plain, 4)
  try {
    return Buffer.concat([nonce, xchacha20poly1305(key, nonce, context).encrypt(plain)]).toString(
      'base64url'
    )
  } finally {
    plain.fill(0)
    json.fill(0)
  }
}
export function open<T>(key: Buffer, encrypted: string, context: Buffer): T {
  const raw = Buffer.from(encrypted, 'base64url')
  const plain = Buffer.from(
    xchacha20poly1305(key, raw.subarray(0, 24), context).decrypt(raw.subarray(24))
  )
  try {
    return JSON.parse(plain.subarray(4, 4 + plain.readUInt32BE()).toString())
  } finally {
    plain.fill(0)
  }
}
export class Device {
  readonly id: string
  readonly device: string
  readonly cert: string
  private readonly key: Buffer
  constructor(
    root: Buffer,
    private signing: Buffer
  ) {
    if (root.length !== 32 || signing.length !== 32) throw Error('Invalid device key')
    const identity = derive(root, 'identity')
    this.id = hex(ed25519.getPublicKey(identity))
    this.device = hex(ed25519.getPublicKey(signing))
    this.cert = hex(ed25519.sign(canonical('device', this.id, this.device), identity))
    identity.fill(0)
    this.key = derive(root, 'wrap')
  }
  snapshot(data: unknown, revision: number, previous: string) {
    const aad = canonical(this.id, revision, previous)
    const vault = randomBytes(32)
    const ciphertext = seal(this.key, { key: hex(vault), data: seal(vault, data, aad) }, aad)
    vault.fill(0)
    const s = { revision, previous, device: this.device, cert: this.cert, ciphertext }
    return { ...s, signature: hex(ed25519.sign(content(this.id, s), this.signing)) }
  }
  read<T>(s: Snapshot, revision: number, hash: string) {
    const valid = verifySnapshot(this.id, s)
    if (
      valid.revision < revision ||
      (revision === valid.revision && fingerprint(JSON.stringify(valid)) !== hash) ||
      (revision + 1 === valid.revision && s.previous !== hash)
    )
      throw Error('Stale or divergent vault')
    const aad = canonical(this.id, s.revision, s.previous)
    const payload = open<{ key: string; data: string }>(this.key, s.ciphertext, aad)
    return open<T>(Buffer.from(payload.key, 'hex'), payload.data, aad)
  }
  async request(origin: string, method: string, revision: number, data?: Snapshot) {
    const path = '/api/v2/vaults/' + this.id + (method === 'POST' ? '/lease' : '')
    const url = origin + path
    const res = await fetch(origin + '/api/v2/vaults/' + this.id + '/challenge', {
      redirect: 'error',
      method: 'POST',
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) throw Error('Sync challenge unavailable')
    const { nonce } = await res.json()
    const body = data ? JSON.stringify(data) : ''
    return fetch(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        'x-nonce': nonce,
        'x-device': this.device,
        'x-cert': this.cert,
        'if-match': String(revision),
        'x-signature': hex(
          ed25519.sign(proof(this.id, method + path, nonce, revision, body), this.signing)
        )
      },
      body: body || undefined
    })
  }
}
