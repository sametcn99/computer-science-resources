import { $ } from 'bun'
import { expect } from 'bun:test'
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
  await $`${compose} build`
  await $`${compose} up -d --no-build --wait --wait-timeout 90 app`
  const address = (await $`${compose} port app 3000`.text()).trim()
  const get = (path: string) =>
    fetch('http://' + address + path, { signal: AbortSignal.timeout(5000) })
  // Validate that the standalone layout contains the app assets and the OG font files.
  const home = await get('/')
  expect(home.ok).toBe(true)
  const image = (await home.text()).match(/property="og:image" content="([^"]+)"/)?.[1]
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
    return page.version
  }
  await $`${compose} up -d --no-build --wait --wait-timeout 120 worker`
  const initial = await ready()
  expect(initial.schemaVersion).toBeGreaterThanOrEqual(1)
  const version = await read()
  const { version: ranking } = await (await get('/collection-search.json?mode=ranking')).json()
  expect(ranking).toMatch(/^[a-f0-9]{64}$/)
  expect((await (await get('/collection-search.json?rank=' + ranking)).json()).rows.length).toBe(24)
  await $`${compose} stop worker`
  expect(await read()).toBe(version)
  await $`${compose} up -d --no-build --wait --wait-timeout 120 worker`
  await ready(Math.max(initial.rss.heartbeat!, initial.metadata.heartbeat!))
  expect(await read()).toBe(version)
  console.log('Verified cold boot, first publication, offline reads and worker restart.')
} catch (error) {
  await $`${compose} logs --tail 40`.nothrow()
  throw error
} finally {
  await $`${compose} down --volumes --rmi local --timeout 5`
}
