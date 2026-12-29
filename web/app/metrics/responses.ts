import { channel } from 'node:diagnostics_channel'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { enabled, note } from './store'
import { navigation } from './traffic'

export function responseGroup(status: number) {
  if (status === 304) return 'notModified'
  if (status >= 500) return 'serverError'
  if (status >= 400) return 'clientError'
  if (status >= 300) return 'redirected'
  if (status >= 200) return 'successful'
  return 'otherResponse'
}

// Read only document classification fields before Next rewrites the request.
// Finish observes the origin's final status. A proxy response is still provisional.
function subscribeRequest(message: unknown) {
  try {
    const { request: req, response: res } = message as {
      request: IncomingMessage
      response: ServerResponse
    }
    if (req.method !== 'GET' || req.headers['sec-fetch-dest'] !== 'document' || !enabled()) return
    const path = req.url?.split('?', 1)[0]
    if (
      !path ||
      !/^\/(?:profile|start|analytics|about|agents|bot|copyright|privacy|publishers|sponsor|stats|terms|rss|rss\/post\/[^/]+|(?:resources|docs)(?:\/.*)?|resource\/[^/]+)?$/.test(
        path
      )
    )
      return
    const headers = new Headers()
    for (const key of [
      'accept',
      'user-agent',
      'sec-fetch-mode',
      'sec-fetch-dest',
      'dnt',
      'sec-gpc',
      'rsc',
      'purpose',
      'x-purpose',
      'sec-purpose',
      'x-moz',
      'next-router-prefetch',
      'next-router-segment-prefetch'
    ]) {
      const value = req.headers[key]
      if (typeof value === 'string') headers.set(key, value)
    }
    if (!navigation({ method: req.method, headers })) return
    res.once('finish', () => note(responseGroup(res.statusCode)))
  } catch {
    // Diagnostics subscribers must never throw into the HTTP server.
  }
}
export function registerResponses() {
  channel('http.server.request.start').subscribe(subscribeRequest)
}
