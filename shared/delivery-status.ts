import type { Connection } from './connections'

export function deliveryError(code: number) {
  if (!code) return 'No response. Check the host, TLS and timeout.'
  if (code === 401 || code === 403) return 'Check the token and posting permissions.'
  if (code === 404 || code === 410) return 'The destination may have been removed. Replace its URL.'
  if (code === 413) return 'Message too large. Shorten the template or omit summaries.'
  if (code === 429) return 'Rate limited. Allow more time between posts.'
  if (code >= 500) return 'Destination unavailable. Check the receiving service.'
  if (code >= 300 && code < 400) return 'Redirect blocked. Enter the final HTTPS URL.'
  return 'Check the request format and required fields.'
}
export function health(c: Connection) {
  if (c.status !== 'active') return c.pauseReason === 'failure' ? 'Failed' : c.status
  if (c.config.feedOnly) return 'Active'
  if (
    (c.lastCode != null && (c.lastCode < 200 || c.lastCode >= 300)) ||
    c.deliveries[0]?.status === 'failed'
  )
    return 'Degraded'
  if (!c.lastAttempt && !c.stats?.delivered) return c.stats?.pending ? 'Queued' : 'Idle'
  return 'Healthy'
}
