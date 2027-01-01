// Traefik probes this private port once a second. Refuse new traffic before
// forwarding SIGTERM to Next, leaving old connections time to finish.
let draining = false
const health = Bun.serve({
  hostname: '0.0.0.0',
  port: 3001,
  fetch: () => new Response(null, { status: draining ? 410 : 204 })
})
const child = Bun.spawn(['bun', 'server.js'], { stdout: 'inherit', stderr: 'inherit' })
async function stop() {
  if (draining) return
  draining = true
  await Bun.sleep(4000)
  child.kill('SIGTERM')
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
const code = await child.exited
await health.stop(true)
process.exit(code)
