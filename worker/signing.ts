import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  type KeyObject
} from 'node:crypto'
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import type { Database } from 'bun:sqlite'
import { signatureBase, signatureParams, type BotKey } from '../shared/bot-signature'
import { crawlerUserAgent } from '../shared/crawler'

function loadPrivateKey(directory?: string) {
  if (!directory) return generateKeyPairSync('ed25519').privateKey
  const file = directory + '/crawler.pk8'
  try {
    const mode = statSync(file).mode
    if (mode & 0o077) throw Error('Unsafe crawler key permissions')
    const key = createPrivateKey({ key: readFileSync(file), format: 'der', type: 'pkcs8' })
    if (key.asymmetricKeyType !== 'ed25519') throw Error('Unexpected crawler key type')
    return key
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const { privateKey } = generateKeyPairSync('ed25519')
    writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'der' }), {
      flag: 'wx',
      mode: 0o600
    })
    return privateKey
  }
}

function makeSigner(privateKey: KeyObject) {
  const { x } = createPublicKey(privateKey).export({ format: 'jwk' })
  if (!x) throw Error('Missing Ed25519 public key')
  const kid = createHash('sha256')
    .update(JSON.stringify({ crv: 'Ed25519', kty: 'OKP', x }))
    .digest('base64url')
  const key: BotKey = { kty: 'OKP', crv: 'Ed25519', use: 'sig', kid, x }
  return {
    key,
    headers(url: URL) {
      const uri = url.href.split('#', 1)[0]
      const params = signatureParams(
        kid,
        Math.floor(Date.now() / 1000),
        randomBytes(16).toString('base64url')
      )
      const signature = sign(null, signatureBase(uri, params), privateKey).toString('base64')
      return {
        'user-agent': crawlerUserAgent,
        'signature-input': 'csbuddy=' + params,
        signature: 'csbuddy=:' + signature + ':'
      }
    }
  }
}
let signer: ReturnType<typeof makeSigner> | undefined
function current() {
  signer ??= makeSigner(loadPrivateKey(process.env.CSBUDDY_BOT_KEY_DIR))
  return signer
}
export function publishKey(db: Database) {
  const { kid, x } = current().key
  db.query('INSERT OR REPLACE INTO crawler_public_key(id,kid,x) VALUES(1,?,?)').run(kid, x)
}
export function signedHeaders(url: URL) {
  return current().headers(url)
}
