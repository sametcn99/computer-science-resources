import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openRuntime } from '../runtime'
import { startCrawler } from '../crawler-state'
import { createPacer } from '../pacing'
import { parseRobots, allowed, checkRobots } from '../robots'
import { botStats } from '../../web/app/bot/status'
import { publicationPolicy } from '../rss/rights'

const root = mkdtempSync(tmpdir() + '/crawler-')
const db = openRuntime(root)
try {
  startCrawler(db)
  expect(botStats(db)).toBeNull()
  const target = new URL('https://sample.example.org/rss')
  const text =
    'User-agent: *\nCrawl-delay: 30\nUser-agent: CSBuddyBot\nCrawl-delay: 4.5\nCSBuddy-Previews: no\nCSBuddy-Excerpts: no'
  const policy = parseRobots(text)
  expect(policy.delay).toBe(4500)
  expect(allowed(target, policy, 'feed')).toBeTrue()
  expect(allowed(target, policy, true)).toBeFalse()
  expect(allowed(target, parseRobots(text + '\nCSBuddy-RSS: no'), 'discovery')).toBeFalse()
  await expect(checkRobots(target, async () => text, false)).rejects.toThrow('Disallowed')
  const article = { url: target.origin + '/news', summary: 'Private excerpt' }
  expect(publicationPolicy(db).apply(article)?.summary).toBe('')
  db.run("INSERT INTO crawler_daily VALUES(date('now','-8 days'),'requests',500)")
  let time = Date.now()
  const pace = () =>
    createPacer(
      () => time,
      async (ms) => {
        time += ms
      },
      () => 0.5
    )
  const p = pace()
  const signal = new AbortController().signal
  const started: number[] = []
  const send = async () => {
    started.push(time)
    return new Response(null, { status: 304 })
  }
  const host = target.hostname
  const first = await p.request(host, signal, async () => new Response('body'))
  const second = p.request(host, signal, send)
  await p.request('other.example.org', signal, send)
  expect(started.length).toBe(1)
  await first.text()
  await second
  expect(started[1] - started[0]).toBe(2125)
  p.delay(host, policy.delay)
  await p.request(host, signal, send)
  expect(started[2] - started[1]).toBe(4625)
  await p.request(
    host,
    signal,
    async () => new Response(null, { status: 429, headers: { 'Retry-After': '120' } })
  )
  await expect(p.request(host, signal, send)).rejects.toThrow('429')
  await expect(pace().request(host, signal, send)).rejects.toThrow('429')
  time += 120000
  await p.request(
    host,
    signal,
    async () =>
      new Response(null, {
        status: 503,
        headers: { 'Retry-After': new Date(time + 60000).toUTCString() }
      })
  )
  await expect(p.request(host, signal, send)).rejects.toThrow('429')
  time += 60000
  await p.request(host, signal, async () => new Response(null, { status: 429 }))
  time += 899000
  await expect(p.request(host, signal, send)).rejects.toThrow('429')
  time += 1000
  await p.request(host, signal, send)
  expect(botStats(db)).toEqual({
    requests: 8,
    robots: 0,
    blocked: 1,
    throttled: 3,
    failed: 1,
    unchanged: 4
  })
  console.log('Verified pacing, shared cooldown, publisher preferences and public counters.')
} finally {
  db.close()
  rmSync(root, { recursive: true, force: true })
}
