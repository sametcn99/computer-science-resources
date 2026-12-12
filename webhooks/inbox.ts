// Local smoke-test receiver. Keep only the last ten messages in memory.
const messages: string[] = []
Bun.serve({
  hostname: '127.0.0.1',
  port: 4319,
  maxRequestBodySize: 262144,
  async fetch(request) {
    if (
      request.headers.get('host') !== '127.0.0.1:4319' ||
      new URL(request.url).pathname !== '/inbox'
    )
      return new Response(null, { status: 404 })
    if (request.method === 'GET')
      return new Response(messages.join('\n\n') || 'Waiting for a webhook…', {
        headers: { 'Content-Type': 'text/plain; charset=UTF-8', 'Cache-Control': 'no-store' }
      })
    if (!request.headers.has('x-csbuddy-delivery')) return new Response(null, { status: 400 })
    const unsubscribe = request.headers.get('x-csbuddy-unsubscribe')
    messages.unshift(
      [new Date().toISOString(), await request.text(), unsubscribe].filter(Boolean).join('\n')
    )
    messages.splice(10)
    return new Response(null, { status: 204 })
  }
})
