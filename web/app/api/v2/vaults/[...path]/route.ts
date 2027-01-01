import { backendReady } from '../../../../backend-ready'
import { isIP } from 'node:net'
async function proxy(req: Request) {
  const target = process.env.VAULT_SERVICE
  const path = new URL(req.url).pathname
  if (!target || !/^\/api\/v2\/vaults\/[0-9a-f]{64}(\/(challenge|lease))?$/.test(path))
    return new Response(null, { status: 404 })
  const headers = new Headers()
  for (const name of ['x-nonce', 'x-device', 'x-cert', 'x-signature', 'if-match'])
    headers.set(name, req.headers.get(name) ?? '')
  const key = process.env.CSBUDDY_CLIENT_IP_HEADER
  if (key) {
    const ip = req.headers.get(key)
    if (!ip || !isIP(ip)) return new Response(null, { status: 400 })
    headers.set('x-client', Bun.SHA256.hash(ip, 'hex'))
  }
  try {
    await backendReady(target)
    const result = await fetch(target + path, {
      method: req.method,
      headers,
      body: req.body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    })
    return new Response(result.body, {
      status: result.status,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' }
    })
  } catch {
    return new Response(null, { status: 503 })
  }
}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE }
