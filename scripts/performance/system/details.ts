import { options, summary } from '../common'

// Only run against the disposable build. Each server gets a fresh ISR cache.
const { runs, output } = options('details', 9)
const rows = []
let paths: string[] = []
for (let restart = 0; restart < runs; restart++) {
  const listener = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() })
  const base = listener.url.origin
  const port = String(listener.port)
  await listener.stop(true)
  const server = Bun.spawn(
    [
      process.execPath,
      '--no-env-file',
      '--bun',
      '../node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      port
    ],
    { cwd: 'web', stdout: 'ignore', stderr: 'inherit' }
  )
  const read = async (path: string) => {
    const response = await fetch(base + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    })
    if (!response.ok) throw Error(path + ' returned ' + response.status)
    return response
  }
  try {
    for (let i = 0; ; i++) {
      await Bun.sleep(100)
      if (server.exitCode !== null || i >= 80) throw Error('Detail server unavailable')
      try {
        if ((await (await read('/rss/meta.json')).json()).count === 100) break
      } catch {
        // Server starting.
      }
    }
    for (const path of [
      '/api/v1/stats',
      '/collection-search.json?mode=ranking',
      '/api/v1/rss/posts',
      '/.well-known/search?q=free%20sql',
      '/'
    ])
      await (await read(path)).arrayBuffer()
    const sitemap = await (await read('/sitemap.xml')).text()
    if (!paths.length) {
      const details = Array.from(
        sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
        (m) => new URL(m[1]).pathname
      ).filter((path) => path.startsWith('/resource/'))
      if (details.length < 60) throw Error('Expected a full catalog')
      paths = [0, 1, 2].map((i) => details[Math.floor((i * details.length) / 60)])
    }
    for (let position = 0; position < paths.length; position++) {
      const path = paths[(position + restart) % paths.length]
      for (const repeat of [false, true]) {
        const start = performance.now()
        const response = await read(path)
        const bytes = (await response.arrayBuffer()).byteLength
        const ms = performance.now() - start
        if (!bytes) throw Error('Empty detail response')
        const cache = response.headers.get('x-nextjs-cache') ?? 'unknown'
        const phase = repeat ? 'repeat' : position === 0 ? 'first' : 'later'
        rows.push({ restart, path, phase, cache, ms, bytes })
      }
    }
  } finally {
    server.kill()
    await server.exited
  }
}
const results = Object.entries(Object.groupBy(rows, (row) => row.phase + '.' + row.cache)).map(
  ([name, samples]) => ({
    name,
    time: summary(samples!.map((s) => s.ms))
  })
)
console.log(results)
await Bun.write(output, JSON.stringify({ runs, results, rows }, null, 2))
