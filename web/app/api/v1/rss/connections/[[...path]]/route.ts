import { isIP } from 'node:net'
async function proxy(request: Request) {
  const origin = process.env.WEBHOOK_SERVICE
  if (!origin) return Response.json({ error: 'Connections service disabled.' }, { status: 503 })
  const path = new URL(request.url).pathname.slice('/api/v1/rss/connections'.length)
  if (!/^([/][a-z0-9-]+){0,2}$/.test(path) || request.headers.get('x-csbuddy') !== 'connections')
    return new Response(null, { status: 400 })
  // Use only a single IP header overwritten by the deployment's trusted edge.
  const clientHeader = process.env.CSBUDDY_CLIENT_IP_HEADER
  const client = clientHeader ? request.headers.get(clientHeader) : null
  if (clientHeader && (!client || !isIP(client)))
    return Response.json({ error: 'Missing trusted client address.' }, { status: 400 })
  try {
    const result = await fetch(origin + (path || '/'), {
      method: request.method,
      headers: {
        'x-csbuddy': 'connections',
        ...(client ? { 'x-csbuddy-client': Bun.SHA256.hash(client, 'hex') } : {}),
        authorization: request.headers.get('authorization') || '',
        'content-type': 'application/json'
      },
      body: request.body,
      cache: 'no-store',
      redirect: 'error'
    })
    return new Response(result.body, {
      status: result.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' }
    })
  } catch {
    return Response.json({ error: 'Connections service offline.' }, { status: 503 })
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE }
