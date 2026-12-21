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
  const ua = h.get('user-agent') ?? ''
  // Match product tokens, never an arbitrary substring of a phone model.
  if (
    /\b(?:meta-webindexer|meta-external\w*|facebookexternalhit|facebookcatalog|googleother|google-inspectiontool|bingpreview|chatgpt-user|claude-user|slurp|ia_archiver|applebot-extended|bytespider|crawler|bot|spider)\b/i.test(
      ua
    ) ||
    /\b(?:google|bing|yandex|gpt|reflection|twitter|ahrefs|semrush|discord|slack|duckduck|apple|amazon|claude|petal|linkedin|oai-search|telegram|chatgpt)bot\b/i.test(
      ua
    ) ||
    /\b[\w.-]{1,60}(?:crawler|spider|bot)(?:-\w+)?\/\d/i.test(ua)
  )
    return 'Crawler'
  if (
    /\b(?:headlesschrome|headless|unfurl|slack-imgproxy|lighthouse|pagespeed|linkcheck|urlscan|safelinks|wget|curl|python-requests|python-urllib|go-http-client|uptimerobot|monitoring|httpclient|postmanruntime|node-fetch|linkpreview|link-preview|preview)\b|^bun\//i.test(
      ua
    )
  )
    return 'Automation'
}
export function acceptsHtml(h: Headers) {
  return (h.get('accept') ?? '')
    .split(',')
    .some(
      (part) => /^\s*text\/html\s*(?:;|$)/i.test(part) && !/;\s*q=0(?:\.0*)?\s*(?:;|$)/i.test(part)
    )
}
export function navigation(req: Pick<Request, 'method' | 'headers'>) {
  const h = req.headers
  return (
    req.method === 'GET' &&
    !!h.get('user-agent') &&
    !optedOut(h) &&
    !automation(h) &&
    h.get('sec-fetch-mode') === 'navigate' &&
    h.get('sec-fetch-dest') === 'document' &&
    acceptsHtml(h)
  )
}
// A hint only. Older pages, extensions and embedded clients can override referrer policy.
export function unusualReferrer(h: Headers) {
  const raw = h.get('referer')
  if (!raw) return false
  try {
    const ref = new URL(raw)
    return ref.host === h.get('host') && ref.pathname !== '/'
  } catch {
    return false
  }
}
export function redirectKind(req: Request) {
  if (req.method !== 'GET' || automation(req.headers)) return 'automatic'
  if (!navigation(req) || req.headers.get('sec-fetch-user') !== '?1') return 'unverified'
  return 'counted'
}
