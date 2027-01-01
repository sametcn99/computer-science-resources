import { backendReady } from '../../backend-ready'
export async function GET(request: Request) {
  const origin = process.env.WEBHOOK_SERVICE
  const path = new URL(request.url).pathname
  if (!origin || !/^\/feeds\/[a-f0-9]{64}\.(xml|atom|json)$/.test(path))
    return new Response(null, { status: 404 })
  try {
    await backendReady(origin)
    const result = await fetch(origin + path, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        'X-CSBuddy': 'connections',
        'If-None-Match': request.headers.get('if-none-match') ?? ''
      }
    })
    const headers = new Headers()
    for (const name of [
      'content-type',
      'cache-control',
      'etag',
      'retry-after',
      'x-robots-tag',
      'referrer-policy',
      'x-content-type-options'
    ]) {
      const value = result.headers.get(name)
      if (value) headers.set(name, value)
    }
    return new Response(result.body, { status: result.status, headers })
  } catch {
    return new Response(null, { status: 503 })
  }
}
