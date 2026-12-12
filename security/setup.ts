import { mkdirSync, writeFileSync } from 'node:fs'
import { randomBytes, generateKeyPairSync } from 'node:crypto'
import { resolve } from 'node:path'

export function provision(root: string) {
  mkdirSync(root, { mode: 0o700, recursive: true })
  function save(name: string, data: Buffer | string) {
    writeFileSync(resolve(root, name), data, { flag: 'wx', mode: 0o600 })
  }
  for (const domain of ['config', 'credential', 'auth']) {
    save(domain, randomBytes(32))
  }
  for (const service of ['engine', 'auth', 'delivery']) {
    const pair = generateKeyPairSync('ed25519')
    save(service + '.pem', pair.privateKey.export({ type: 'pkcs8', format: 'pem' }))
    save(service + '.pub', pair.publicKey.export({ type: 'spki', format: 'pem' }))
  }
  save('hpke', randomBytes(32))
}
