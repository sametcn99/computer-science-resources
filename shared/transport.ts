import { CipherSuite, DhkemP256HkdfSha256, HkdfSha256, Aes256Gcm } from '@hpke/core'
export const suite = new CipherSuite({
  kem: new DhkemP256HkdfSha256(),
  kdf: new HkdfSha256(),
  aead: new Aes256Gcm()
})
const encode = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
function context(path: string) {
  return new TextEncoder().encode('csbuddy:hosted:2:' + path)
}
export async function pack(key: string, path: string, fields: unknown) {
  const recipientPublicKey = await suite.kem.deserializePublicKey(decode(key))
  const data = JSON.stringify({ fields, expires: Date.now() + 120000, nonce: crypto.randomUUID() })
  const { ct, enc } = await suite.seal(
    { recipientPublicKey, info: context(path) },
    new TextEncoder().encode(data)
  )
  return { ct: encode(ct), enc: encode(enc) }
}
export async function unpack(
  recipientKey: CryptoKeyPair,
  path: string,
  packet: { ct: string; enc: string }
) {
  const bytes = await suite.open(
    { recipientKey, enc: decode(packet.enc), info: context(path) },
    decode(packet.ct)
  )
  return JSON.parse(new TextDecoder().decode(bytes))
}
