// Use request metadata only during classification. Never persist an agent or URL.
export function optedOut(h: Headers) {
  return h.get('dnt') === '1' || h.get('sec-gpc') === '1'
}
export function automation(h: Headers) {
  if (
    h.has('next-router-prefetch') ||
    h.has('next-router-segment-prefetch') ||
    ['purpose', 'sec-purpose', 'x-purpose', 'x-moz'].some((k) =>
      /prefetch|preview|prerender|preload/i.test(h.get(k) ?? '')
    )
  )
    return 'Prefetch'
  if (h.has('rsc')) return 'Next.js data'
  if (
    /bot|spider|crawl|preview|slurp|facebookexternalhit|headless|unfurl|facebookcatalog|meta-external|lighthouse|pagespeed|linkcheck|urlscan|safelinks|wget|curl\/|python-requests|python-urllib|go-http-client|uptime|monitoring|httpclient|postmanruntime|node-fetch|^bun\//i.test(
      h.get('user-agent') ?? ''
    )
  )
    return 'Crawler'
}
export function navigation(req: Request) {
  const h = req.headers
  return (
    req.method === 'GET' &&
    !!h.get('user-agent') &&
    !optedOut(h) &&
    !automation(h) &&
    h.get('sec-fetch-mode') === 'navigate' &&
    h.get('sec-fetch-dest') === 'document' &&
    (h.get('accept') ?? '')
      .split(',')
      .some(
        (part) =>
          /^\s*text\/html\s*(?:;|$)/i.test(part) && !/;\s*q=0(?:\.0*)?\s*(?:;|$)/i.test(part)
      )
  )
}
export function redirectKind(req: Request) {
  if (req.method !== 'GET' || automation(req.headers)) return 'automatic'
  if (!navigation(req) || req.headers.get('sec-fetch-user') !== '?1') return 'unverified'
  return 'counted'
}
