import { backendReady } from '../../../../../backend-ready'
import { isIP } from 'node:net'
async function proxy(request: Request) {
  const origin = process.env.CONNECTIONS_AUTH_SERVICE
  if (!origin) return Response.json({ error: 'Connections service disabled.' }, { status: 503 })
  const path = new URL(request.url).pathname.slice('/api/v1/rss/connections'.length)
  if (!/^([/][a-z0-9-]+){0,2}$/.test(path) || request.headers.get('x-csbuddy') !== 'connections')
    return new Response(null, { status: 400 })
  // Use only a single IP header overwritten by the deployment's trusted edge.
  const browser = request.headers.get('x-csbuddy-browser') === '1'
  const source = request.headers.get('origin')
  const site =
    process.env.CSBUDDY_DEMO === '1'
      ? request.headers.get('host') === 'localhost:3010'
        ? 'http://localhost:3010'
        : 'http://127.0.0.1:3010'
      : new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev').origin
  if (
    browser &&
    ((source && source !== site) ||
      (!['GET', 'HEAD'].includes(request.method) && source !== site) ||
      ['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? ''))
  )
    return new Response(null, { status: 403 })
  const clientHeader = process.env.CSBUDDY_CLIENT_IP_HEADER
  const client = clientHeader ? request.headers.get(clientHeader) : null
  if (clientHeader && (!client || !isIP(client)))
    return Response.json({ error: 'Missing trusted client address.' }, { status: 400 })
  try {
    await backendReady(origin)
    const result = await fetch(origin + (path || '/'), {
      method: request.method,
      headers: {
        'x-csbuddy': 'connections',
        ...(client ? { 'x-csbuddy-client': Bun.SHA256.hash(client, 'hex') } : {}),
        ...(browser
          ? {
              'x-csbuddy-browser': '1',
              cookie:
                request.headers
                  .get('cookie')
                  ?.split(/; */)
                  .find((v) =>
                    v.startsWith(
                      site.startsWith('https:') ? '__Host-csbuddy-session=' : 'csbuddy-demo='
                    )
                  ) ?? '',
              'x-csrf': request.headers.get('x-csrf') ?? '',
              'x-passkey': request.headers.get('x-passkey') ?? '',
              'x-confirm': request.headers.get('x-confirm') ?? ''
            }
          : {}),
        authorization: request.headers.get('authorization') || '',
        'content-type': 'application/json'
      },
      body: request.body,
      cache: 'no-store',
      redirect: 'error'
    })
    const cookie = result.headers.get('set-cookie')
    return new Response(result.body, {
      status: result.status,
      headers: {
        ...(cookie ? { 'Set-Cookie': cookie } : {}),
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store'
      }
    })
  } catch {
    return Response.json({ error: 'Connections service offline.' }, { status: 503 })
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE }
