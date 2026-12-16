import { forumFields, payloadProblem } from '../shared/payloads'
import { telegramTarget } from '../shared/telegram'
export { schema } from '../shared/connection-schema'
import { createHmac } from 'node:crypto'
import { publicDestination } from '../shared/public-destination'
import { telegramChat, telegramToken, render, sample, type Config } from '../shared/connections'

function headers(c: Config) {
  const values = JSON.parse(c.headers || '{}')
  if (!values || Array.isArray(values) || typeof values !== 'object') throw Error()
  const result = new Headers()
  for (const [name, value] of Object.entries(values)) {
    if (
      !/^(authorization|api-key|x-[\w-]+)$/i.test(name) ||
      /^(x-forwarded-|x-real-ip|x-original-|x-rewrite-|x-csbuddy-|x-http-method)/i.test(name) ||
      typeof value !== 'string' ||
      /[^\x20-\x7e]/.test(value)
    )
      throw Error()
    result.set(name, value)
  }
  return result
}
export function validate(c: Config) {
  if (c.feedOnly) return
  if (payloadProblem(c)) throw Error(payloadProblem(c))
  if (c.provider === 'Telegram') {
    const token = c.url.match(/^https:\/\/api\.telegram\.org\/bot([^/]+)\/sendMessage$/)?.[1]
    if (
      !token ||
      !telegramToken.test(token) ||
      !telegramChat.test(c.telegramChatId) ||
      c.format !== 'JSON' ||
      c.method !== 'POST'
    )
      throw Error()
  }
  headers(c)
  if (new URL(c.url).hash || c.template.split('{{').length > 65) throw Error()
  if (c.quietStart && c.quietStart === c.quietEnd) throw Error()
  new Intl.DateTimeFormat('en', { timeZone: c.timezone })
  if (Boolean(c.quietStart) !== Boolean(c.quietEnd)) throw Error()
  render(c, [sample], 'test', 'rss.test', new Date().toISOString())
}
export const demo = 'http://127.0.0.1:4319/inbox'
export async function send(
  c: Config,
  body: string,
  id: string,
  unsubscribe?: string,
  notification: Record<string, string> = {}
) {
  const url = new URL(c.url)
  if (c.provider === 'Discord' && url.protocol === 'https:') {
    if (c.thread) url.searchParams.set('thread_id', c.thread)
    if (c.forum) url.searchParams.delete('thread_id')
    if (c.payload || (c.format === 'JSON' && Array.isArray(JSON.parse(body)?.components))) {
      url.searchParams.set('wait', 'true')
      if (c.format === 'JSON' && Array.isArray(JSON.parse(body)?.components))
        url.searchParams.set('with_components', 'true')
    }
  }
  const signal = AbortSignal.timeout(c.timeout * 1000)
  const local = Bun.env.CSBUDDY_DEMO === '1' && url.href === demo
  const address = local ? url : await publicDestination(url, signal)
  const h = headers(c)
  if (c.provider === 'ntfy') {
    for (const [key, value] of Object.entries(notification)) {
      if (!h.has(key) && value)
        h.set(
          key,
          /[^\x20-\x7e]/.test(value)
            ? '=?UTF-8?B?' + Buffer.from(value).toString('base64') + '?='
            : value
        )
    }
    if (!h.has('X-Priority')) h.set('X-Priority', String(c.ntfyPriority || 3))
    if (c.ntfyTags && !h.has('X-Tags')) h.set('X-Tags', c.ntfyTags)
  }
  h.set('host', url.host)
  h.set(
    'content-type',
    c.format === 'Text'
      ? 'text/plain'
      : c.format === 'Form'
        ? 'application/x-www-form-urlencoded'
        : 'application/json'
  )
  h.set('X-CSBuddy-Delivery', id)
  if (unsubscribe) {
    h.set('X-CSBuddy-Unsubscribe', unsubscribe)
    h.set('List-Unsubscribe', '<' + unsubscribe + '>')
    // Human-facing integrations hide HTTP headers. Preserve custom request bodies.
    if (c.provider === 'ntfy' && c.format === 'Text') body += '\nUnsubscribe: ' + unsubscribe
    if (c.format === 'JSON' && ['Discord', 'Slack', 'Gotify'].includes(c.provider)) {
      const payload = JSON.parse(body)
      if (c.provider === 'Slack' && Array.isArray(payload?.blocks) && payload.blocks.length < 50)
        payload.blocks.push({
          type: 'context',
          elements: [{ type: 'mrkdwn', text: '<' + unsubscribe + '|Unsubscribe>', verbatim: true }]
        })
      const field =
        c.provider === 'Discord' ? 'content' : c.provider === 'Slack' ? 'text' : 'message'
      if (typeof payload?.[field] === 'string') {
        payload[field] += '\nUnsubscribe: ' + unsubscribe
        body = JSON.stringify(payload)
      }
    }
  }
  if (c.secret)
    h.set(
      'X-CSBuddy-Signature',
      'sha256=' + createHmac('sha256', c.secret).update(body).digest('hex')
    )
  if (Buffer.byteLength(body) > 262144) throw Error()
  const response = await fetch(address, {
    method: c.method,
    body,
    headers: h,
    signal,
    redirect: 'manual',
    proxy: false,
    ...(!local ? { tls: { serverName: url.hostname } } : {})
  })
  let retry = response.headers.get('retry-after')
  if (['Telegram', 'Discord'].includes(c.provider) && response.status === 429) {
    const reader = response.body?.getReader()
    let result: { retry_after?: number; parameters?: { retry_after?: number } } | undefined
    if (reader) {
      try {
        let text = ''
        const decoder = new TextDecoder()
        while (text.length <= 8192) {
          const chunk = await reader.read()
          if (chunk.done) {
            result = JSON.parse(text)
            break
          }
          text += decoder.decode(chunk.value, { stream: true })
        }
      } catch {
        /* Prefer the HTTP status on invalid provider replies. */
      } finally {
        await reader.cancel().catch(() => {})
      }
    }
    const seconds = c.provider === 'Discord' ? result?.retry_after : result?.parameters?.retry_after
    if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0)
      retry = String(seconds)
  } else await response.body?.cancel()
  return {
    code: response.status,
    retry:
      retry && (Number.isFinite(+retry) || Number.isFinite(Date.parse(retry)))
        ? Math.min(
            86400000,
            Math.max(0, Number.isFinite(+retry) ? +retry * 1000 : Date.parse(retry) - Date.now())
          )
        : 0
  }
}
export function challenge(c: Config, code: string, recovery = false) {
  const text = recovery
    ? 'CSBuddy recovery code for ' +
      c.name +
      ': ' +
      code +
      ' (expires in 10 minutes). Keep private.'
    : 'CSBuddy verification code ' + code
  if (c.provider === 'Telegram')
    return JSON.stringify({
      ...telegramTarget(c.telegramChatId, c.telegram?.thread),
      text,
      disable_notification: c.telegram?.silent,
      protect_content: c.telegram?.protect
    })
  if (c.format === 'Text') return text
  if (c.format === 'Form')
    return new URLSearchParams({
      event: recovery ? 'webhook.recovery' : 'webhook.verification',
      challenge: code
    }).toString()
  if (c.provider === 'Discord')
    return JSON.stringify({
      ...forumFields(c, 'CSBuddy verification'),
      content: text,
      allowed_mentions: { parse: [] }
    })
  if (c.provider === 'Slack') return JSON.stringify({ text, thread_ts: c.thread || undefined })
  if (c.provider === 'Gotify') return JSON.stringify({ message: text })
  return JSON.stringify({
    event: recovery ? 'webhook.recovery' : 'webhook.verification',
    challenge: code,
    ...(recovery ? { name: c.name } : {})
  })
}
