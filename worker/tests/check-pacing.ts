import { inspector } from '../inspector'
import { expect, spyOn } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openRuntime } from '../runtime'
import { startCrawler } from '../crawler-state'
import { createPacer } from '../pacing'
import { parseRobots, allowed, checkRobots } from '../robots'
import { botStats, sourceAccess } from '../../web/app/bot/status'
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
  const now = Date.now()
  db.run("INSERT INTO feeds(url,posts,due) VALUES('https://sample.example.org/private/rss','[]',0)")
  for (const name of ['one', 'two'])
    db.run("INSERT INTO sources VALUES(?,'https://sample.example.org/private/rss',0)", [
      'https://example.org/' + name
    ])
  for (const href of [
    'sample.example.org/private',
    'sample.example.org/private/open',
    'sample.example.org/public',
    'expired.example.org/page',
    'unknown.example.org/page',
    'norSS.example.org/page'
  ])
    db.run('INSERT INTO sources(url,discovery) VALUES(?,0)', ['https://' + href])
  const save = (host: string, body: string, expires = now + 60000) =>
    db.run('INSERT OR REPLACE INTO crawler_rules VALUES(?,?,?)', [
      host,
      JSON.stringify(parseRobots('User-agent: *\n' + body)),
      expires
    ])
  save('sample.example.org', 'Disallow: /private\nAllow: /private/open\nCSBuddy-Previews: no')
  save('expired.example.org', 'Disallow: /', now)
  save('norss.example.org', 'CSBuddy-RSS: no')
  expect(sourceAccess(db, now)).toEqual({ blocked: 4, evaluated: 6, total: 8 })
  db.run(
    "INSERT INTO crawler_daily VALUES(date('now'),'blocked',300) ON CONFLICT DO UPDATE SET n=300"
  )
  expect(sourceAccess(db, now + 15001)?.blocked).toBe(4)
  save('sample.example.org', 'Allow: /')
  expect(sourceAccess(db, now + 31000)?.blocked).toBe(1)
  expect(sourceAccess(db, now + 61000)).toEqual({ blocked: 0, evaluated: 0, total: 8 })
  const origin = 'https://refresh.example.org'
  const page = origin + '/blog'
  const rss = origin + '/rss'
  const targetURL = new URL(rss)
  const later = Date.now() + 3600000
  db.run("INSERT INTO feeds(url,posts,due) VALUES(?,'[]',?)", [rss, later])
  db.run('INSERT INTO sources VALUES(?,?,?)', [page, rss, later])
  const unchanged = async () => {
    throw Error('Unexpected worker fetch')
  }
  await checkRobots(targetURL, async () => 'User-agent: *\nAllow: /')
  let calls = 0
  let next = 'User-agent: *\nDisallow: /rss\nCSBuddy-Excerpts: no\nCrawl-delay: 7'
  const inspect = inspector(async (url) => {
    calls++
    expect(url.pathname).toBe('/robots.txt')
    if (!next) throw Error('Timeout')
    return parseRobots(next)
  })
  const submit = (address: string) =>
    inspect(new Request('http://worker/inspect', { method: 'POST', body: address }))
  const clock = spyOn(Date, 'now').mockReturnValue(now)
  try {
    const [a, b] = await Promise.all([submit(page), submit(rss)])
    expect(await a.json()).toMatchObject({ synced: true, rss: true, links: true, delay: 7000 })
    expect(await b.json()).toMatchObject({ synced: true, rss: false })
    expect(calls).toBe(1)
    await expect(checkRobots(targetURL, unchanged)).rejects.toThrow('Disallowed')
    db.run("UPDATE feeds SET error='Error: Disallowed by robots.txt', failures=1 WHERE url=?", [
      rss
    ])
    expect(
      db.query('SELECT host FROM crawler_links WHERE host=?').get(targetURL.hostname)
    ).toBeTruthy()
    expect(await (await submit(rss)).json()).toMatchObject({ rss: false })
    expect(calls).toBe(1)
    clock.mockReturnValue(now + 61000)
    next = ''
    expect((await submit(page)).status).toBe(503)
    await expect(checkRobots(targetURL, unchanged)).rejects.toThrow('Disallowed')
    clock.mockReturnValue(now + 122000)
    next = 'User-agent: *\nAllow: /'
    expect(await (await submit(page)).json()).toMatchObject({ synced: true, links: false })
    await checkRobots(targetURL, unchanged)
    expect(
      db.query('SELECT host FROM crawler_links WHERE host=?').get(targetURL.hostname)
    ).toBeNull()
    expect(db.query('SELECT due,failures FROM feeds WHERE url=?').get(rss)).toEqual({
      due: now + 122000,
      failures: 1
    })
    const saved = db
      .query<{ policy: string }, [string]>('SELECT policy FROM crawler_rules WHERE host=?')
      .get(targetURL.hostname)!
    expect(allowed(targetURL, JSON.parse(saved.policy), 'feed')).toBeTrue()
    expect(await (await submit('https://unlisted.example.org/')).json()).toMatchObject({
      synced: false
    })
    expect(
      db.query("SELECT 1 FROM crawler_rules WHERE host='unlisted.example.org'").get()
    ).toBeNull()
  } finally {
    clock.mockRestore()
  }
  console.log('Verified pacing, shared cooldown, publisher preferences and public counters.')
} finally {
  db.close()
  rmSync(root, { recursive: true, force: true })
}
