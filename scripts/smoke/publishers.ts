// Only mounted by the offline Compose test. The production worker still parses and publishes XML.
Object.assign(Bun.dns, { lookup: async () => [{ address: '8.8.8.8', family: 4, ttl: 60 }] })
Object.assign(globalThis, {
  fetch: async (_address: URL, options: RequestInit) => {
    const headers = new Headers(options.headers)
    if (
      headers.get('host') === 'news.ycombinator.com' &&
      headers.get('accept')?.includes('application/rss+xml')
    )
      return new Response(
        '<rss><channel><item><title>Deployment canary</title><link>https://example.org/canary</link></item></channel></rss>'
      )
    return new Response(null, { status: 404 })
  }
})
