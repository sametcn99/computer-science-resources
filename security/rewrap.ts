import { Database } from 'bun:sqlite'
import { dirname } from 'node:path'
import { Box, readKey } from './box'

const [, , domain, file, current, next] = process.argv
if (!['auth', 'credential', 'config'].includes(domain) || !next)
  throw Error('Usage: rewrap <domain> <database> <current-key-file> <new-key-file>')
const db = new Database(file, { create: false })
try {
  const key = readKey(next, dirname(file))
  const box = new Box(db, readKey(current, dirname(file)), domain, false)
  box.rewrap(key)
  new Box(db, key, domain, false)
  db.run('PRAGMA wal_checkpoint(TRUNCATE)')
  console.log('Rewrapped keys verified. Mount the replacement before restarting this service.')
} finally {
  db.close()
}
