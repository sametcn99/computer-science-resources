import { enabled, local, hour, failure, note } from './store'
import { navigation, automation, optedOut, unusualReferrer } from './traffic'

// Keep a bounded set of counters, grouped by the request hour even across midnight.
const counts = new Map<string, { bucket: number; metric: string; label: string; n: number }>()
let timer: ReturnType<typeof setTimeout> | undefined
export function observe(req: Request, path: string) {
  if (!enabled() || req.method === 'HEAD' || optedOut(req.headers)) return
  const h = req.headers
  const service =
    path === '/mcp'
      ? 'MCP'
      : path === '/api/webmcp'
        ? 'WebMCP'
        : path.startsWith('/api/')
          ? 'API'
          : undefined
  const group =
    service ?? automation(h) ?? (h.get('accept')?.includes('text/html') ? 'HTML requests' : 'Other')
  const bucket = Math.floor(Date.now() / hour)
  function add(metric: string, label: string) {
    const key = metric + label + bucket
    const row = counts.get(key)
    if (row) row.n++
    else counts.set(key, { bucket, metric, label, n: 1 })
  }
  add('requests', group)
  if (!service && req.method === 'GET') {
    if (group === 'Crawler') note('crawlerRequests')
    else if (group === 'Automation') note('automatedRequests')
    else if (group === 'Prefetch') note('prefetchRequests')
    else if (navigation(req)) {
      add('coverage', 'html')
      note('candidates')
      if (unusualReferrer(h)) note('suspected')
    }
  }
  if (timer) return
  timer = setTimeout(() => {
    timer = undefined
    try {
      const handle = local()
      handle.transaction(() => {
        for (const { bucket, metric, label, n } of counts.values())
          handle.run(
            'INSERT INTO metric_hourly VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n',
            [bucket, metric, label, n]
          )
      })()
    } catch {
      failure()
    } finally {
      counts.clear()
    }
  }, 1000)
  timer.unref()
}
