import { enabled, local, hour, failure } from './store'
// Count request classes only. No URLs or client identifiers enter this buffer.
const counts = new Map<string, number>()
let timer: ReturnType<typeof setTimeout> | undefined
export function observe(req: Request, path: string) {
  if (!enabled() || req.method === 'HEAD') return
  const h = req.headers
  const group =
    path === '/mcp'
      ? 'MCP'
      : path === '/api/webmcp'
        ? 'WebMCP'
        : path.startsWith('/api/')
          ? 'API'
          : /bot|spider|crawl|preview|slurp|headless|unfurl/i.test(h.get('user-agent') ?? '')
            ? 'Crawler'
            : h.has('next-router-prefetch') ||
                /prefetch/i.test(h.get('purpose') ?? h.get('sec-purpose') ?? '')
              ? 'Prefetch'
              : h.has('rsc')
                ? 'Next.js data'
                : h.get('accept')?.includes('text/html')
                  ? 'HTML requests'
                  : 'Other'
  counts.set(group, (counts.get(group) ?? 0) + 1)
  if (timer) return
  timer = setTimeout(() => {
    timer = undefined
    try {
      const handle = local()
      handle.transaction(() => {
        for (const [label, n] of counts)
          handle.run(
            "INSERT INTO metric_hourly VALUES(?,'requests',?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n",
            [Math.floor(Date.now() / hour), label, n]
          )
      })()
    } catch {
      failure()
    } finally {
      counts.clear()
    }
  }, 15000)
}
