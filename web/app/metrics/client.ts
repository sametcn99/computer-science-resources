import { parseUrl } from '../browser-url'
import { campaigns, type Action } from './schema'

export function optedOut() {
  return (
    typeof window === 'undefined' ||
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
  )
}
export function acquisition(referrer: string) {
  const host = parseUrl(referrer)?.hostname ?? ''
  const domains: Record<string, string> = {
    'google.com': 'Google',
    'bing.com': 'Bing',
    'duckduckgo.com': 'DuckDuckGo',
    'github.com': 'GitHub',
    'reddit.com': 'Reddit',
    'linkedin.com': 'LinkedIn',
    'news.ycombinator.com': 'Hacker News',
    'x.com': 'X',
    't.co': 'X',
    'chatgpt.com': 'AI assistants',
    'claude.ai': 'AI assistants',
    'perplexity.ai': 'AI assistants',
    't.me': 'Telegram',
    'discord.com': 'Discord'
  }
  const domain = Object.keys(domains).find((k) => host === k || host.endsWith('.' + k))
  const source = !host
    ? 'Direct / unknown'
    : host === location.hostname
      ? 'Internal'
      : domain
        ? domains[domain]
        : 'Other'
  const tag = new URLSearchParams(location.search).get('utm_campaign') ?? ''
  return { source, campaign: campaigns.includes(tag) ? tag : '' }
}
export function deliveryId() {
  if (typeof crypto === 'undefined') return
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  if (typeof crypto.getRandomValues !== 'function') return
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20)
  ].join('-')
}
export function send(
  event: string,
  fields: Record<string, string> = {},
  rss?: { url: string; key?: string; received?: (headers: Headers) => void }
) {
  if (optedOut()) return
  const eventId = deliveryId()
  if (!eventId) return
  const target = rss?.url ?? '/api/metrics'
  const init: RequestInit = {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    referrerPolicy: 'origin',
    headers: rss
      ? {
          'x-event-id': eventId,
          ...(rss.key ? { 'x-open-key': rss.key } : {}),
          'x-view-source': fields.source ?? '',
          'x-view-mode': fields.mode ?? '',
          'x-view-campaign': fields.campaign ?? ''
        }
      : { 'content-type': 'application/json' },
    body: rss ? undefined : JSON.stringify({ v: '1', eventId, event, ...fields })
  }
  async function attempt(retry: boolean) {
    try {
      const res = await fetch(target, init)
      if (res.status === 204) rss?.received?.(res.headers)
      if (res.status < 500) return
    } catch {
      /* Retry only this delivery. */
    }
    if (retry && !optedOut()) setTimeout(() => void attempt(false), 500)
  }
  void attempt(true)
}
export function feature(name: Action) {
  send(name)
}
