import { $ } from 'bun'
import { expect } from 'bun:test'
import { initial as connectionDefaults } from '../shared/connections'
import type { WorkerStatus } from '../shared/runtime/worker-status'

// Always isolate volumes, networks and images from any running Compose project.
const project = 'csbuddy-smoke-' + crypto.randomUUID()
const compose = [
  'docker',
  'compose',
  '-p',
  project,
  '-f',
  'compose.yaml',
  '-f',
  'scripts/smoke/compose.yaml'
]
try {
  await $`bun scripts/backend-compose.ts --check`
  await $`docker compose -f compose.backend.yaml config --quiet`
  await $`${compose} build`
  await $`${compose} up -d --no-build --wait --wait-timeout 90 app webhooks connections-auth connections-delivery vault-sync telegram discord`
  const address = (await $`${compose} port app 3000`.text()).trim()
  const get = (path: string) =>
    fetch('http://' + address + path, { signal: AbortSignal.timeout(5000) })
  for (const key of ['live', 'ready']) {
    const response = await get('/health/' + key)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect((await response.json())[key]).toBe(true)
  }
  // Validate that the standalone layout contains the app assets and the OG font files.
  const analytics = await get('/api/analytics/summary')
  expect(analytics.status).toBe(200)
  expect((await analytics.json()).views).toBe(0)
  const home = await fetch('http://' + address + '/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 Chrome/140.0',
      Accept: 'text/html',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate'
    }
  })
  expect(home.ok).toBe(true)
  const html = await home.text()
  expect(html).toContain('https://discord.com/oauth2/authorize?client_id=123456789123456789')
  await $`${compose} exec -T discord bun -e ${`
    import {Database} from 'bun:sqlite'
    const db=new Database('/data/discord.sqlite',{readonly:true})
    if(db.query('SELECT count(*) n FROM subscriptions').get().n)process.exit(1)
  `}`
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1]
  if (!image) throw Error('Missing home Open Graph image')
  const preview = await get(new URL(image).pathname)
  expect(preview.headers.get('content-type')).toBe('image/png')
  expect([...new Uint8Array(await preview.arrayBuffer()).slice(0, 4)]).toEqual([137, 80, 78, 71])
  expect((await get('/logo.svg')).headers.get('content-type')).toContain('image/svg+xml')
  expect((await get('/worker.json')).status).toBe(503)
  expect((await (await get('/rss/meta.json')).json()).count).toBe(0)
  async function ready(since = 0) {
    for (let i = 0; i < 45; i++) {
      const response = await get('/worker.json')
      const data: WorkerStatus = await response.json()
      if (
        response.ok &&
        data.healthy &&
        data.rss.heartbeat! > since &&
        data.metadata.heartbeat! > since
      )
        return data
      await Bun.sleep(1000)
    }
    throw Error('Missing new worker heartbeats or RSS publication')
  }
  async function read() {
    const page = await (await get('/rss/search.json?q=canary')).json()
    expect(page.total).toBe(1)
    expect(page.rows[0].title).toBe('Deployment canary')
    expect((await (await get('/rss/posts.json')).json())[0]).toEqual(page.rows[0])
    const id = page.rows[0].articleId
    expect(id).toBeString()
    expect((await get('/rss/post/' + id)).status).toBe(200)
    const redirect = await fetch('http://' + address + '/go/' + id + '?via=telegram', {
      headers: {
        'User-Agent': 'Mozilla/5.0 Chrome/140.0',
        Accept: 'text/html',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-User': '?1'
      },
      redirect: 'manual'
    })
    expect(redirect.status).toBe(302)
    expect(redirect.headers.get('location')).toContain('utm_campaign=telegram')
    const top = await (await get('/rss/most-read.json?window=7d')).json()
    expect(top.rows[0].articleId).toBe(id)
    expect(top.rows[0].opens).toBeGreaterThan(0)
    return page.version
  }
  await $`${compose} up -d --no-build --wait --wait-timeout 120 worker`
  const initial = await ready()
  const coverage = await (
    await get('/api/analytics/summary?from=' + new Date().toISOString().slice(0, 10))
  ).json()
  expect(coverage.details.successful).toBeGreaterThanOrEqual(1)
  expect(await (await get('/rss')).text()).toContain('https://t.me/csbuddy_smoke')
  const receipt =
    await $`${compose} exec -T telegram bun --preload /telegram.ts dist/check.js test-message`.text()
  expect(receipt).toContain('Sent test message 42')
  // Insert an event after the initial cursor is established and verify the running service delivers it.
  const state = async () =>
    await $`${compose} exec -T telegram bun -e ${`
    import {Database} from 'bun:sqlite'
    const db = new Database('/data/telegram.sqlite',{readonly:true})
    db.run('PRAGMA busy_timeout=3000')
    console.log(JSON.stringify({cursor:db.query('SELECT cursor FROM progress').get()?.cursor,
      receipt:db.query("SELECT message FROM queue WHERE url='https://example.org/new'").get()?.message}))
  `}`.json()
  for (let i = 0; i < 25 && (await state()).cursor == null; i++) await Bun.sleep(1000)
  expect((await state()).cursor).toBeNumber()
  await $`${compose} exec -T worker bun -e ${`
    import {Database} from 'bun:sqlite'
    const db = new Database('/storage/csbuddy.sqlite')
    db.run('PRAGMA busy_timeout=3000')
    const url = 'https://example.org/new'
    const payload = JSON.parse(db.query('SELECT payload FROM rss_events LIMIT 1').get().payload)
    db.run('INSERT INTO rss_events(url,payload,discovered) VALUES(?,?,?)',[url,JSON.stringify({...payload,url}),Date.now()])
  `}`
  for (let i = 0; i < 25 && !(await state()).receipt; i++) await Bun.sleep(1000)
  expect((await state()).receipt).toBe(42)
  const operational =
    await $`${compose} exec -T webhooks bun -e 'console.log(JSON.stringify(await (await fetch("http://127.0.0.1:4318/internal/metrics")).json()))'`.json()
  expect(operational.worker.workerRssBytes).toBeGreaterThan(0)
  expect(operational.webhookProcessRssBytes).toBeGreaterThan(0)
  expect(operational.queue.depth).toBe(0)
  expect(
    (
      await fetch('http://' + address + '/api/v1/rss/connections/internal/metrics', {
        headers: { 'X-CSBuddy': 'connections' }
      })
    ).ok
  ).toBeFalse()
  expect(initial.schemaVersion).toBeGreaterThanOrEqual(1)
  const version = await read()
  const { version: ranking } = await (await get('/collection-search.json?mode=ranking')).json()
  expect(ranking).toMatch(/^[a-f0-9]{64}$/)
  expect((await (await get('/collection-search.json?rank=' + ranking)).json()).rows.length).toBe(24)
  const management = 'http://' + address + '/api/v1/rss/connections'
  const headers = { 'X-CSBuddy': 'connections', 'Content-Type': 'application/json' }
  const created = await fetch(management, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...connectionDefaults, name: 'Canary', feedOnly: true, query: 'canary' })
  })
  expect(created.status).toBe(200)
  const { id, token } = await created.json()
  const access = { ...headers, Authorization: 'Bearer ' + token }
  const { feedToken } = await (await fetch(management + '/' + id, { headers: access })).json()
  const root = '/feeds/' + feedToken
  expect((await (await get(root + '.json')).json()).items[0].title).toBe('Deployment canary')
  const ranked = await fetch(management + '/' + id, {
    method: 'PATCH',
    headers: access,
    body: JSON.stringify({
      ...connectionDefaults,
      name: 'Top canary',
      feedOnly: true,
      mostRead: '7d',
      limit: 1
    })
  })
  expect(ranked.status).toBe(200)
  const feed = await (await get(root + '.json')).json()
  expect(feed.title).toBe('Top canary')
  expect(feed.items).toHaveLength(1)
  expect(feed.items[0].title).toBe('Deployment canary')
  await $`${compose} restart webhooks`
  await $`${compose} up -d --no-build --wait --wait-timeout 60 webhooks`
  for (const suffix of ['.xml', '.atom'])
    expect(await (await get(root + suffix)).text()).toContain('Deployment canary')
  expect((await fetch(management + '/' + id, { method: 'DELETE', headers: access })).ok).toBeTrue()
  expect((await get(root + '.json')).status).toBe(404)
  await $`${compose} stop worker`
  expect(await read()).toBe(version)
  await $`${compose} up -d --no-build --wait --wait-timeout 120 worker`
  await ready(Math.max(initial.rss.heartbeat!, initial.metadata.heartbeat!))
  expect(await read()).toBe(version)
  await $`${compose} stop -t 10 connections-auth`
  const session = fetch('http://' + address + '/api/v1/rss/connections/session', {
    headers: { 'X-CSBuddy': 'connections', 'X-CSBuddy-Browser': '1' },
    signal: AbortSignal.timeout(15000)
  })
  await Bun.sleep(500)
  await $`${compose} start connections-auth`
  expect((await session).status).toBe(200)
  const services = ['webhooks', 'connections-auth', 'connections-delivery', 'vault-sync']
  const started = Date.now()
  await $`${compose} stop -t 10 ${services}`
  for (const service of services) {
    const id = (await $`${compose} ps -aq ${service}`.text()).trim()
    expect((await $`docker inspect --format "{{.State.ExitCode}}" ${id}`.text()).trim()).toBe('0')
  }
  console.log('Service shutdown (ms)', Date.now() - started)
  console.log('Verified cold boot, first publication, offline reads and worker restart.')
} catch (error) {
  await $`${compose} logs --tail 40`.nothrow()
  throw error
} finally {
  await $`${compose} down --volumes --rmi local --timeout 5`
}
