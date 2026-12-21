import { inspector } from '../worker/inspector'
import { parseRobots } from '../worker/robots'
import { signedHeaders } from '../worker/signing'
import { chromium } from 'playwright'
import { expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { openRuntime } from '../worker/runtime'
import { count, startCrawler } from '../worker/crawler-state'

const root = mkdtempSync(tmpdir() + '/bot-ui-')
const db = openRuntime(root)
startCrawler(db)
count('requests')
db.run("INSERT INTO sources(url,discovery) VALUES('https://blocked.example.org/blog',0)")
db.run('INSERT INTO crawler_rules VALUES(?,?,?)', [
  'blocked.example.org',
  JSON.stringify(parseRobots('User-agent: *\nDisallow: /')),
  Date.now() + 3600000
])
const baseURL = 'http://127.0.0.1:34379'
const fixture = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch: inspector(
    async (url) => {
      if (url.hostname === 'missing.example.org') throw Error('Timeout')
      return parseRobots(
        'User-agent: *\nDisallow: /private/\nAllow: /private/public$\nCrawl-delay: 5'
      )
    },
    async (url, mode, _signal, guard) => {
      await guard(url)
      const content =
        mode === 'discovery'
          ? '<link rel="alternate" type="application/rss+xml" href="/posts.xml"><link rel="alternate" type="application/atom+xml" href="/private/hidden.xml"><a href="/rss">RSS</a>'
          : url.pathname === '/rss'
            ? '<html><a href="/feed.json">JSON Feed</a><a href="/posts.xml">RSS</a></html>'
            : url.pathname === '/feed.json'
              ? JSON.stringify({
                  version: 'https://jsonfeed.org/version/1.1',
                  title: 'Journal',
                  items: []
                })
              : '<rss version="2.0"><channel><item><title>Example</title><link>https://publisher.example.org/story</link></item></channel></rss>'
      return { url, bytes: new TextEncoder().encode(content) }
    }
  )
})
const server = Bun.spawn(['sh', 'web/run-next.sh', 'start', '-H', '127.0.0.1', '-p', '34379'], {
  env: {
    ...process.env,
    CSBUDDY_STORAGE: root,
    CRAWLER_INSPECTOR: fixture.url.origin,
    NEXT_TELEMETRY_DISABLED: '1'
  },
  stdout: 'ignore',
  stderr: 'inherit'
})
try {
  for (let tries = 0; tries < 50; tries++) {
    if (server.exitCode !== null) throw Error('Local server exited')
    try {
      if ((await fetch(baseURL + '/bot/status.json')).ok) break
    } catch {}
    await Bun.sleep(100)
  }
  const response = await fetch(baseURL + '/bot/status.json')
  expect(response.status).toBe(200)
  const status = await response.json()
  expect(Object.keys(status).sort()).toEqual([
    'daysUTC',
    'sourceAccess',
    'totals',
    'userAgent',
    'verification'
  ])
  const jwks = await (await fetch(baseURL + '/bot/keys.json')).json()
  expect(jwks.keys.length).toBe(1)
  expect(Object.keys(jwks.keys[0]).sort()).toEqual(['crv', 'kid', 'kty', 'use', 'x'])
  expect(status.sourceAccess).toEqual({ blocked: 1, evaluated: 1, total: 1 })
  expect(status.totals.requests).toBe(1)
  const browser = await chromium.launch({ args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage({
      baseURL,
      permissions: ['clipboard-read', 'clipboard-write'],
      serviceWorkers: 'block'
    })
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
    )
    page.setDefaultTimeout(5000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/bot', { waitUntil: 'networkidle' })
    await page.getByText('Unique sources blocked by robots.txt').waitFor()
    const check = async (address: string, text: string) => {
      await page.getByLabel('Public resource URL').fill(address)
      await page.getByRole('button', { name: 'Check URL' }).click()
      await page.locator('#check').getByText(text, { exact: false }).first().waitFor()
    }
    const suggest = page.getByRole('link', { name: 'Suggest this collection' })
    const collection = page.getByRole('checkbox', { name: /This URL lists an English collection/ })
    await check('http://127.0.0.1', 'Enter a public HTTPS')
    db.run("INSERT INTO feeds(url,posts,due) VALUES('https://feeds.example.org/private/go','[]',0)")
    db.run(
      "INSERT INTO sources(url,feed,discovery) VALUES('https://go.dev/blog/','https://feeds.example.org/private/go',0)"
    )
    await check('go.dev/blog?utm_source=test#top', 'Already in the catalog')
    await page.getByText('Feed access blocked.', { exact: false }).waitFor()
    await page.getByText('Worker rules updated', { exact: false }).waitFor()
    expect(await page.locator('#check').textContent()).not.toContain('feeds.example.org')
    expect(
      db
        .query(
          "SELECT count(*) AS n FROM crawler_rules WHERE host IN ('feeds.example.org','go.dev')"
        )
        .get()
    ).toEqual({ n: 2 })
    expect(await page.locator('#check li a').first().isVisible()).toBeTrue()
    expect(await page.locator('#check details a[href^="/resource/"]').count()).toBe(0)
    expect(await suggest.count()).toBe(0)
    const blog = '/resource/sametcc.me-blog-99ff08d1c8'
    for (const address of ['sametcc.me', 'www.sametcc.me/', 'sametcc.me/blog/post']) {
      await check(address, 'Site already in the catalog')
      expect(await page.locator('#check a[href="' + blog + '"]').count()).toBe(1)
      expect(await suggest.count()).toBe(0)
    }
    for (const address of ['sametcc.me/blog/', 'https://csbuddy.dev' + blog]) {
      await check(address, 'Already in the catalog')
      expect(await page.locator('#check code').first().textContent()).toBe(
        'https://sametcc.me/blog' + (address.endsWith('/') ? '/' : '')
      )
    }
    await page.getByRole('button', { name: 'Check feed', exact: true }).click()
    await page.getByText('Feed already in use', { exact: true }).waitFor()
    expect(await page.getByLabel('Public resource URL').inputValue()).toBe(
      'https://sametcc.me/rss.xml'
    )
    await page.getByRole('button', { name: 'Check homepage' }).click()
    await page.getByText('Site already in the catalog', { exact: true }).waitFor()
    expect(await suggest.count()).toBe(0)
    await check('missing.example.org', 'Access unknown')
    expect(await suggest.count()).toBe(0)
    await check('publisher.example.org/private/test', 'Blocked')
    expect(await suggest.count()).toBe(0)
    await check('publisher.example.org/private/public', 'This URL lists an English collection')
    expect(await suggest.count()).toBe(0)
    await collection.check()
    await page.getByText('Subscription pages', { exact: true }).waitFor()
    await page.getByText('Verified JSON Feed', { exact: false }).first().waitFor()
    await page.getByText('Verified XML', { exact: false }).first().waitFor()
    await page.getByText('Advertised · not downloaded', { exact: false }).first().waitFor()
    await page
      .getByLabel('Feed to include in the suggestion')
      .selectOption('https://publisher.example.org/feed.json')
    const issue = new URL((await suggest.getAttribute('href'))!)
    expect(issue.searchParams.get('url')).toBe('https://publisher.example.org/private/public')
    expect(issue.searchParams.get('feed')).toBe('https://publisher.example.org/feed.json')
    expect(issue.searchParams.get('template')).toBe('resource.yml')
    await collection.uncheck()
    expect(await suggest.count()).toBe(0)
    await collection.check()
    await check('publisher.example.org/private/blocked', 'Blocked')
    expect(await collection.count()).toBe(0)
    expect(await suggest.count()).toBe(0)
    const url = new URL('https://publisher.example.org/blog?topic=web&lang=en')
    const h = signedHeaders(url)
    const field = (name: string) => page.locator('#verify input[name="' + name + '"]')
    await field('uri').fill(url.href)
    await field('agent').fill(h['user-agent'])
    await field('input').fill(h['signature-input'])
    await field('signature').fill(h.signature)
    const verify = page.getByRole('button', { name: 'Verify signature' })
    await verify.click()
    await page.getByText('Valid CSBuddyBot signature.', { exact: true }).waitFor()
    await verify.click()
    await page.getByText('Already checked', { exact: false }).waitFor()
    await field('uri').fill(url.origin + '/changed')
    await verify.click()
    await page.getByText('Unverified. Check', { exact: false }).waitFor()
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 860 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
      ).toBeTrue()
    }
    for (const box of await page.locator('#preferences').getByRole('checkbox').all())
      await box.uncheck()
    await page.getByLabel('Minimum seconds').fill('10')
    await page.getByRole('button', { name: 'Copy rules' }).click()
    await page.getByText('Copied', { exact: true }).waitFor()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'User-agent: CSBuddyBot\nDisallow: /\nCSBuddy-RSS: no\nCSBuddy-Previews: no\nCSBuddy-Excerpts: no\nCrawl-delay: 10'
    )
    await page.getByLabel('Minimum seconds').fill('1')
    await page.locator('#preferences').getByRole('alert').waitFor()
    const counter = page.locator('#activity dd [aria-hidden]').first()
    await counter.scrollIntoViewIfNeeded()
    await page.getByRole('button', { name: 'Pause updates' }).click()
    db.run("UPDATE crawler_daily SET n=253 WHERE event='requests'")
    await page.getByRole('button', { name: 'Resume updates' }).click()
    await page.waitForFunction(
      () => document.querySelector('#activity dd [aria-hidden]')?.textContent === '253'
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.getByRole('button', { name: 'Pause updates' }).click()
    count('requests')
    await page.getByRole('button', { name: 'Resume updates' }).click()
    await page.waitForFunction(
      () => document.querySelector('#activity dd [aria-hidden]')?.textContent === '254'
    )
    expect(errors).toEqual([])
    console.log(
      'Verified /bot, aggregate API, Ed25519 verification, controls, clipboard and narrow layout.'
    )
  } finally {
    await browser.close()
  }
} finally {
  fixture.stop(true)
  server.kill()
  await server.exited
  db.close()
  rmSync(root, { recursive: true, force: true })
}
