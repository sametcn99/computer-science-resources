import { crawlerUserAgent } from './crawler'

export type BotKey = { kty: 'OKP'; crv: 'Ed25519'; use: 'sig'; kid: string; x: string }
export const keyURL = 'https://csbuddy.dev/bot/keys.json'
export const lifetime = 120
const components = '("@method" "@target-uri" "user-agent")'
export function signatureParams(kid: string, created: number, nonce: string) {
  return `${components};created=${created};expires=${created + lifetime};nonce="${nonce}";keyid="${kid}";alg="ed25519"`
}
export function signatureBase(uri: string, params: string) {
  return new TextEncoder().encode(
    `"@method": GET\n"@target-uri": ${uri}\n"user-agent": ${crawlerUserAgent}\n"@signature-params": ${params}`
  )
}
export type SignedRequest = {
  method: string
  uri: string
  userAgent: string
  input: string
  signature: string
}

// Fixed CSBuddyBot RFC 9421 profile. Never fetch a key from a request-supplied URL.
export async function verifyBot(
  request: SignedRequest,
  keys: BotKey[],
  claim: (id: string, expires: number) => boolean | Promise<boolean>,
  now = Math.floor(Date.now() / 1000)
) {
  const { method, uri, userAgent, input, signature } = request
  if (
    method !== 'GET' ||
    userAgent !== crawlerUserAgent ||
    !URL.canParse(uri) ||
    !uri.startsWith('https://') ||
    uri.includes('#')
  )
    return false
  const url = new URL(uri)
  if (url.href !== uri || url.username || url.password) return false
  const match = /;created=(\d{10});expires=(\d{10});nonce="([\w-]{22})";keyid="([\w-]{43})";/.exec(
    input
  )
  if (!match || !/^csbuddy=:[A-Za-z0-9+/]{86}==:$/.test(signature)) return false
  const [, created, expires, nonce, kid] = match
  const params = signatureParams(kid, Number(created), nonce)
  if (input !== 'csbuddy=' + params || Number(created) > now + 5 || Number(expires) <= now)
    return false
  const jwk = keys.find(
    (k) => k.kid === kid && k.crv === 'Ed25519' && k.kty === 'OKP' && k.use === 'sig'
  )
  if (!jwk) return false
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'OKP', crv: 'Ed25519', x: jwk.x },
    'Ed25519',
    false,
    ['verify']
  )
  const bytes = Uint8Array.from(atob(signature.slice(9, -1)), (c) => c.charCodeAt(0))
  if (!(await crypto.subtle.verify('Ed25519', key, bytes, signatureBase(uri, params)))) return false
  return claim(kid + ':' + nonce, Number(expires))
}
