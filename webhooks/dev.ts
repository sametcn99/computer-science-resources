import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
const root = Bun.env.WEBHOOK_STORAGE ?? mkdtempSync(tmpdir() + '/csbuddy-demo-')
const env: Record<string, string> = {
  ...(process.env as Record<string, string>),
  WEBHOOK_SERVICE: 'http://127.0.0.1:4318',
  ENGINE_SERVICE: 'http://127.0.0.1:4318',
  CONNECTIONS_AUTH_SERVICE: 'http://127.0.0.1:4321',
  DELIVERY_SERVICE: 'http://127.0.0.1:4320',
  VAULT_SERVICE: 'http://127.0.0.1:4322',
  VAULT_DB: root + '/vaults.sqlite',
  CSBUDDY_DEMO: '1',
  WEBHOOK_BIND: '127.0.0.1',
  WEBHOOK_STORAGE: root + '/config',
  CONFIG_KEY_FILE: root + '/keys-engine/config',
  AUTH_STORAGE: root + '/auth',
  AUTH_KEY_FILE: root + '/keys-auth/auth',
  CREDENTIAL_STORAGE: root + '/credentials',
  CREDENTIAL_KEY_FILE: root + '/keys-delivery/credential',
  UMAMI_SCRIPT_URL: ''
}
if (
  (await Bun.spawn(['bun', 'security/bootstrap.ts'], {
    env: { ...env, BOOTSTRAP_ROOT: root },
    stderr: 'inherit'
  }).exited) !== 0
)
  throw Error('Setup failed')
if (Bun.env.CONNECTIONS_FIXTURE === '1') {
  env.CSBUDDY_STORAGE = mkdtempSync(tmpdir() + '/csbuddy-fixture-')
  if (await Bun.spawn(['bun', 'worker/tests/rss-fixture.ts'], { env, stderr: 'inherit' }).exited)
    throw Error('Fixture unavailable')
}
const processes = [
  ['bun', 'webhooks/inbox.ts'],
  ['bun', 'webhooks/main.ts'],
  ['bun', 'webhooks/auth.ts'],
  ['bun', 'webhooks/delivery.ts'],
  ['bun', 'vault-sync/server.ts'],
  ...(Bun.env.CONNECTIONS_FIXTURE === '1' ? [] : [['bun', 'worker/rss/loop.ts', '--watch']]),
  ['sh', 'web/run-next.sh', 'dev', '-H', '127.0.0.1', '-p', '3010']
].map((cmd, i) =>
  Bun.spawn(cmd, {
    env: { ...env, SERVICE_KEYS: root + '/keys-' + (['', 'engine', 'auth', 'delivery'][i] ?? '') },
    stdout: 'inherit',
    stderr: 'inherit'
  })
)
function stop() {
  for (const child of processes) if (child.exitCode === null) child.kill()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.exitCode = await Promise.race(processes.map((child) => child.exited))
stop()
await Promise.all(processes.map((child) => child.exited))
