import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
import { argon2idAsync } from '@noble/hashes/argon2.js'
import { open, seal } from './vault'
import { canonical, fingerprint } from '../shared/vault-protocol'

function format(root: Buffer) {
  const key = root.toString('hex')
  return 'CSB2-' + key + '-' + fingerprint(key).slice(0, 8)
}
function parse(text: string) {
  const [, key, sum] = text.trim().split('-')
  if (
    !/^[0-9a-f]{64}$/.test(key) ||
    format(Buffer.from(key, 'hex')) !== 'CSB2-' + key + '-' + sum ||
    text.trim() !== format(Buffer.from(key, 'hex'))
  )
    throw Error('Check the recovery key')
  return Buffer.from(key, 'hex')
}
export async function getKey(file: string, command: string) {
  const identity = { service: 'dev.csbuddy.connections', name: 'vault' }
  if (command === 'init') {
    const root = randomBytes(32)
    writeFileSync(file, format(root) + '\n', { flag: 'wx', mode: 0o600 })
    return
  }
  if (command === 'keychain') {
    await Bun.secrets.set({ ...identity, value: format(parse(readFileSync(file, 'utf8'))) })
    return
  }
  if (command === 'protect' || (existsSync(file) && readFileSync(file, 'utf8').startsWith('{'))) {
    const path = Bun.env.PRIVATE_PASSWORD_FILE
    if (!path) throw Error('Set PRIVATE_PASSWORD_FILE to a separate password file')
    const pw = readFileSync(path)
    if (pw.length < 16) throw Error('Use a longer password')
    const record = command === 'protect' ? null : JSON.parse(readFileSync(file, 'utf8'))
    const salt = record ? Buffer.from(record.salt, 'hex') : randomBytes(16)
    const key = Buffer.from(await argon2idAsync(pw, salt, { t: 3, m: 65536, p: 1, dkLen: 32 }))
    const context = canonical('local-recovery')
    if (command === 'protect') {
      const box = seal(key, format(parse(readFileSync(file, 'utf8'))), context)
      writeFileSync(file + '.protected', JSON.stringify({ salt: salt.toString('hex'), box }), {
        flag: 'wx',
        mode: 0o600
      })
      return
    }
    return parse(open<string>(key, record.box, context))
  }
  const saved = existsSync(file) ? readFileSync(file, 'utf8') : await Bun.secrets.get(identity)
  if (!saved) throw Error('Provide a recovery file or provision the system keychain first')
  return parse(saved)
}
