import { count, crawlerDB } from './crawler-state'

export class HttpError extends Error {
  constructor(
    public status: number,
    public retryAfter: string | null
  ) {
    super('HTTP ' + status)
  }
}
export function retryTime(raw: string | null, now: number) {
  if (!raw) return 0
  const time = /^\d+$/.test(raw.trim()) ? now + Number(raw) * 1000 : Date.parse(raw)
  return Number.isFinite(time) && time > now ? Math.min(time, 8640000000000000) : 0
}
type Slot = {
  tail: Promise<void>
  last: number
  delay: number
  jitter: number
  until: number
  earliest: number
  users: number
}
export function createPacer(
  now = Date.now,
  sleep = (ms: number) => Bun.sleep(ms),
  random = Math.random
) {
  const slots = new Map<string, Slot>()
  let sweep = 0
  function slot(host: string) {
    if (now() > sweep) {
      sweep = now() + 3600000
      for (const [name, item] of slots)
        if (!item.users && item.earliest <= now() && item.last + 7200000 < now()) slots.delete(name)
    }
    let item = slots.get(host)
    if (!item) {
      const row = crawlerDB()
        ?.query<{ until: number; retry: number }, [string]>(
          'SELECT until,retry FROM crawler_wait WHERE host=?'
        )
        .get(host)
      item = {
        tail: Promise.resolve(),
        last: 0,
        delay: 2000,
        jitter: 0,
        until: row?.retry ?? 0,
        earliest: row?.until ?? 0,
        users: 0
      }
      slots.set(host, item)
    }
    return item
  }
  function persist(host: string, s: Slot) {
    s.earliest = Math.max(s.earliest, s.last + s.delay + s.jitter, s.until)
    crawlerDB()
      ?.query('INSERT OR REPLACE INTO crawler_wait VALUES(?,?,?)')
      .run(host, s.earliest, s.until)
  }
  function delay(host: string, ms: number) {
    const s = slot(host)
    s.delay = Math.max(2000, ms)
    if (s.last) persist(host, s)
  }
  async function request(
    host: string,
    signal: AbortSignal,
    send: () => Promise<Response>,
    robots = false
  ) {
    const s = slot(host)
    const previous = s.tail
    let unlock!: () => void
    s.tail = new Promise<void>((resolve) => {
      unlock = resolve
    })
    s.users++
    await previous
    let done = false
    function release() {
      if (done) return
      done = true
      s.users--
      unlock()
    }
    try {
      signal.throwIfAborted()
      const due = s.earliest
      const wait = due - now()
      if (s.until > now() || wait > 15000) throw new HttpError(429, String(Math.ceil(wait / 1000)))
      if (wait > 0) await sleep(wait)
      signal.throwIfAborted()
      s.last = now()
      s.jitter = Math.floor(random() * 251)
      persist(host, s)
      count('requests')
      if (robots) count('robots')
      const response = await send()
      const retry = retryTime(response.headers.get('retry-after'), now())
      if (response.status === 429 || retry) {
        count('throttled')
        s.until = Math.max(s.until, retry || now() + 900000)
        persist(host, s)
      }
      if (response.status === 304) count('unchanged')
      if (response.status >= 500) count('failed')
      if (!response.body) {
        release()
        return response
      }
      // Hold the slot until consumption or cancellation, not just until headers arrive.
      const reader = response.body.getReader()
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const chunk = await reader.read()
            if (chunk.done) {
              controller.close()
              release()
            } else controller.enqueue(chunk.value)
          } catch (error) {
            controller.error(error)
            release()
          }
        },
        async cancel(reason) {
          try {
            await reader.cancel(reason)
          } finally {
            release()
          }
        }
      })
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      })
    } catch (error) {
      if (!(error instanceof HttpError)) count('failed')
      release()
      throw error
    }
  }
  return { delay, request }
}
export const pacer = createPacer()
