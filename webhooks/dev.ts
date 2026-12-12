export {}
const env = {
  ...(process.env as Record<string, string>),
  WEBHOOK_SERVICE: 'http://127.0.0.1:4318',
  CSBUDDY_DEMO: '1',
  WEBHOOK_BIND: '127.0.0.1',
  UMAMI_SCRIPT_URL: ''
}
const processes = [
  ['bun', 'webhooks/inbox.ts'],
  ['bun', 'webhooks/main.ts'],
  ['bun', 'worker/rss/loop.ts', '--watch'],
  ['sh', 'web/run-next.sh', 'dev', '-H', '127.0.0.1', '-p', '3010']
].map((cmd) => Bun.spawn(cmd, { env, stdout: 'inherit', stderr: 'inherit' }))
function stop() {
  for (const child of processes) if (child.exitCode === null) child.kill()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.exitCode = await Promise.race(processes.map((child) => child.exited))
stop()
await Promise.all(processes.map((child) => child.exited))
