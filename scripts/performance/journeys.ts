import { displayClick } from '../rss-controls'
import { chromium, type Page } from 'playwright'
import { options, save, snapshot, summary } from './common'

const { base, output, runs, values } = options('journeys', 10, ['--profile', '--latency'])
const profile = values.get('--profile') ?? 'desktop'
if (!['desktop', 'mobile'].includes(profile)) throw Error('Expected desktop or mobile')
const mobile = profile === 'mobile'
const latency = Number(values.get('--latency') ?? 0)
if (!Number.isFinite(latency) || latency < 0 || latency > 1000) throw Error('Use 0–1000 ms latency')
const before = await snapshot(base)
const browser = await chromium.launch()
const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const cpu = mobile ? 4 : 1
type Goal = {
  path?: string
  selector: string
  count?: number
  param?: [string, string]
  data?: string
}
declare global {
  interface Window {
    journey: { start: number; long: number[] }
  }
}
async function observe(page: Page) {
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  if (latency) {
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency,
      downloadThroughput: -1,
      uploadThroughput: -1
    })
  }
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(3000)
    window.journey = { start: 0, long: [] }
    const state = window.journey
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.startTime >= state.start) state.long.push(e.duration)
    }).observe({ type: 'longtask' })
  })
}
async function finish(page: Page, goal: Goal) {
  return page.evaluate(async (goal) => {
    const state = window.journey
    const start = state.start
    const frame = () => new Promise(requestAnimationFrame)
    const entries = () =>
      (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(
        (e) => e.startTime >= start && e.initiatorType === 'fetch'
      )
    const visible = () =>
      [...document.querySelectorAll(goal.selector)].filter((el) => el.getClientRects().length)
        .length
    const target = () =>
      (!goal.path || location.pathname === goal.path) &&
      (!goal.param || new URLSearchParams(location.search).get(goal.param[0]) === goal.param[1])
    let urlMs: number | undefined
    let stable = 0
    while (stable < 2) {
      if (performance.now() - start > 15000)
        throw Error(
          JSON.stringify({
            goal,
            url: location.href,
            visible: visible(),
            fetches: entries().map((e) => e.name)
          })
        )
      if (target()) urlMs ??= performance.now() - start
      const ready =
        target() &&
        visible() >= (goal.count ?? 1) &&
        !document.querySelector('[data-loading-screen],.skeleton-results') &&
        (!goal.data ||
          entries().some((e) => e.name.includes(goal.data!) && e.responseStatus === 200))
      stable = ready ? stable + 1 : 0
      if (stable < 2) await frame()
    }
    const ms = performance.now() - start
    const requests = entries().map((e) => {
      const url = new URL(e.name)
      const mode =
        url.searchParams.get('mode') ??
        (url.searchParams.has('pick') ? 'pick' : url.searchParams.has('_rsc') ? 'rsc' : 'page')
      return {
        path: url.pathname,
        mode,
        rank: url.searchParams.has('rank'),
        status: e.responseStatus,
        transfer: e.transferSize,
        bytes: e.decodedBodySize,
        start: e.startTime - start,
        end: e.responseEnd - start
      }
    })
    return {
      ms,
      urlMs,
      longMs: state.long.reduce((s, n) => s + n, 0),
      requests,
      bytes: requests.reduce((s, e) => s + e.bytes, 0),
      transfer: requests.reduce((s, e) => s + e.transfer, 0)
    }
  }, goal)
}
const rows: Record<string, Awaited<ReturnType<typeof finish>>[]> = {}
async function run(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(12000)
  await observe(page)
  const archive = '.results > :is(.card,.source-stack)'
  const feed = '.feed-results .results > :is(.card[data-post-url],.source-stack)'
  const route = (path: string): Goal => ({ path, selector: archive })
  async function step(name: string, goal: Goal, action?: () => Promise<unknown>, event = 'click') {
    if (action) {
      const crossing = name === 'saved.rss' || name === 'rss.resources'
      await page.evaluate(
        ({ event, crossing }) => {
          const s = window.journey
          s.start = -1
          function mark() {
            s.start = performance.now()
            if (crossing)
              sessionStorage.setItem('journeyStart', String(performance.timeOrigin + s.start))
            s.long = []
          }
          if (event === 'history') mark()
          else window.addEventListener(event, mark, { once: true, capture: true })
        },
        { event, crossing }
      )
      await action()
      if (crossing) {
        // The RSS boundary loads a new document. Translate the click to its time origin.
        await page.waitForURL((url) => url.pathname === goal.path)
        await page.evaluate(() => {
          const start = sessionStorage.getItem('journeyStart')
          if (!start) throw Error('Missing navigation timestamp')
          window.journey.start = Number(start) - performance.timeOrigin
          sessionStorage.removeItem('journeyStart')
        })
      } else if ((await page.evaluate(() => window.journey.start)) <= 0)
        throw Error('Expected a same-document ' + event + ' for ' + name)
    } else await page.goto('/')
    const result = await finish(page, goal).catch((e) => {
      console.error(name)
      throw e
    })
    rows[name] ??= []
    rows[name].push(result)
    console.log(name, result.ms.toFixed(1), result.requests.length)
  }
  async function nav(name: string, path: string, goal = route(path)) {
    if (mobile) await page.getByRole('button', { name: 'Open navigation' }).click()
    const link = page
      .locator((mobile ? '[role=dialog]' : 'aside') + ' a[href="' + path + '"]')
      .first()
    await step(name, goal, () => link.click())
  }
  await step('initial.home', { path: '/', selector: 'main h1' })
  const category = '/resources/interactive'
  const topic = category + '/sql-practice'
  await nav('home.category', category)
  await nav('category.topic', topic)
  await nav('topic.resources', '/resources')
  const pageNumber = (n: number): Goal => ({
    selector: '.pagination [aria-current=page][aria-label="Page ' + n + '"]',
    path: '/resources/page/' + n
  })
  await step('resources.next', pageNumber(2), () => page.getByLabel('Next page').click())
  const input = page.getByLabel('Go to page')
  await input.fill('100')
  await step('next.jump100', pageNumber(100), () => input.press('Enter'), 'keydown')
  const card = page.locator('main .results .card:visible').first()
  const link = card.locator('h2 a')
  const path = await link.getAttribute('href')
  if (!path) throw Error('Expected detail link')
  await step('jump.detail', { path, selector: '.profile h1' }, () => link.click())
  await step('detail.more', { selector: '.results .card', count: 12 }, () =>
    page.getByRole('button', { name: 'Load more similar resources' }).click()
  )
  await step('detail.back', pageNumber(100), () => page.goBack(), 'history')
  await step('bookmark', { selector: '.results .bookmark[aria-pressed=true]' }, () =>
    card.locator('.bookmark').click()
  )
  await step(
    'bookmark.saved',
    {
      path: '/resources',
      param: ['saved', '1'],
      selector: 'main .results[aria-busy=false] .bookmark[aria-pressed=true]'
    },
    () => page.getByRole('button', { name: 'Saved', exact: true }).click()
  )
  await nav('saved.rss', '/rss', { path: '/rss', selector: feed })
  await step('rss.more', { selector: feed, count: 47 }, () => page.locator('.rss-more').click())
  await step('rss.mark', { selector: '.rss-toggle[aria-label^="Mark as unread"]' }, () =>
    page.locator('.rss-toggle:visible').first().click()
  )
  await step('rss.unread', { param: ['view', 'unread'], selector: feed, data: 'mode=keys' }, () =>
    page.getByRole('button', { name: 'Unread', exact: true }).click()
  )
  await step('rss.compact', { selector: '.feed-results[data-view=compact] .results' }, () =>
    displayClick(page, 'Compact view')
  )
  await nav('rss.resources', '/resources')
  const search = page.getByRole('searchbox')
  await step(
    'resources.search',
    { selector: archive, param: ['q', 'python'], data: 'q=python' },
    () => search.fill('python'),
    'input'
  )
  await step(
    'search.free',
    { selector: archive, param: ['price', 'free'], data: 'price=free' },
    () => page.getByRole('button', { name: 'Free', exact: true }).click()
  )
  if (errors.length) throw Error(errors.join('\n'))
}
try {
  for (let i = 0; i < runs; i++) {
    const page = await browser.newPage({ baseURL: base, viewport, reducedMotion: 'reduce' })
    try {
      await run(page)
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
const results = Object.fromEntries(
  Object.entries(rows).map(([name, samples]) => [
    name,
    {
      time: summary(samples.map((s) => s.ms)),
      requests: summary(samples.map((s) => s.requests.length)),
      bytes: summary(samples.map((s) => s.bytes)),
      transfer: summary(samples.map((s) => s.transfer)),
      long: summary(samples.map((s) => s.longMs)),
      samples
    }
  ])
)
await save(output, base, before, {
  runs,
  profile,
  cpu,
  latency,
  viewport,
  chromium: browser.version(),
  results
})
