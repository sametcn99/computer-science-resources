import { expect } from 'bun:test'
import { chromium, type Page } from 'playwright'
import { readOptions } from './cli-options'

type Metrics = Record<string, number | undefined>
type LayoutShift = PerformanceEntry & { hadRecentInput: boolean; value: number }

declare global {
  interface Window {
    benchmarkVitals: { lcp?: number; cls: number }
  }
}

const { values, positionals } = readOptions(['--runs', '--output', '--baseline', '--profile'])
if (positionals.length) throw new Error('Unexpected argument ' + positionals[0])
const output = values.get('--output')
const baselinePath = values.get('--baseline')
const profileName = values.get('--profile') ?? 'desktop'
const runs = Number(values.get('--runs') ?? '3')
expect(Number.isInteger(runs) && runs > 0, '--runs must be a positive integer').toBeTruthy()
const profiles = {
  desktop: { viewport: { width: 1440, height: 900 }, cpu: 1 },
  mobile: { viewport: { width: 390, height: 844 }, cpu: 4 }
}
if (profileName !== 'desktop' && profileName !== 'mobile')
  throw new Error('Use --profile desktop or --profile mobile')
const profile = profiles[profileName]
const baseURL = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const samples = new Map<string, number[]>()
function record(name: string, metrics: Metrics) {
  for (const [key, value] of Object.entries(metrics)) {
    if (value === undefined || !Number.isFinite(value)) continue
    const label = name + '.' + key
    const values = samples.get(label)
    if (values) values.push(value)
    else samples.set(label, [value])
  }
}
async function timed(fn: () => Promise<unknown>) {
  const start = performance.now()
  await fn()
  return performance.now() - start
}
async function painted(page: Page) {
  await page.evaluate(
    () =>
      new Promise<number>((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
}
const browser = await chromium.launch()
async function scenario(name: string, path: string, interact?: (page: Page) => Promise<Metrics>) {
  const context = await browser.newContext({
    baseURL,
    viewport: profile.viewport,
    reducedMotion: 'reduce'
  })
  try {
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(20000)
    if (profile.cpu > 1) {
      const cdp = await context.newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu })
    }
    await page.addInitScript(() => {
      window.benchmarkVitals = { lcp: undefined, cls: 0 }
      new PerformanceObserver((entries) => {
        window.benchmarkVitals.lcp = entries.getEntries().at(-1)?.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries() as LayoutShift[])
          if (!entry.hadRecentInput) window.benchmarkVitals.cls += entry.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    const response = await page.goto(path, { waitUntil: 'load' })
    expect(response?.ok(), path).toBeTruthy()
    await painted(page)
    record(
      name,
      await page.evaluate(() => {
        const nav = (performance.getEntriesByType('navigation') as PerformanceNavigationTiming[])[0]
        const scripts = (
          performance.getEntriesByType('resource') as PerformanceResourceTiming[]
        ).filter((entry) => entry.initiatorType === 'script')
        return {
          ttfb_ms: nav.responseStart,
          load_ms: nav.loadEventEnd,
          fcp_ms: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          lcp_at_load_ms: window.benchmarkVitals.lcp,
          layout_shift_at_load: window.benchmarkVitals.cls,
          html_bytes: nav.decodedBodySize,
          html_transfer_bytes: nav.transferSize,
          script_transfer_bytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
          dom_nodes: document.getElementsByTagName('*').length
        }
      })
    )
    if (interact) record(name, await interact(page))
    expect(errors, path).toStrictEqual([])
  } finally {
    await context.close()
  }
}
async function search(page: Page, query: string, href: string) {
  await page.getByRole('searchbox').fill(query)
  await page.getByRole('heading', { name: 'Search results' }).waitFor()
  // A grouped match has a visible summary and hidden member links.
  const match = `h2 a[href="${href}"]`
  await page
    .locator(`.results ${match}:visible, .results details:has(${match}) > summary:visible`)
    .first()
    .waitFor()
  await painted(page)
}
async function transfers(page: Page) {
  return page.evaluate(() => {
    const data = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(
      (entry) =>
        /^(\/collection-search\.json|\/rss\/.*\.json|\/suggestions\.json)/.test(
          new URL(entry.name).pathname
        )
    )
    return {
      data_requests: data.length,
      data_transfer_bytes: data.reduce((sum, item) => sum + item.transferSize, 0),
      data_body_bytes: data.reduce((sum, item) => sum + item.decodedBodySize, 0)
    }
  })
}
async function api(name: string, path: string) {
  const start = performance.now()
  const response = await fetch(new URL(path, baseURL))
  const headersAt = performance.now()
  expect(response.ok, path).toBeTruthy()
  const body = await response.arrayBuffer()
  record(name, {
    ttfb_ms: headersAt - start,
    total_ms: performance.now() - start,
    body_bytes: body.byteLength
  })
}
try {
  const manifest = await (await fetch(new URL('/site.webmanifest', baseURL))).json()
  expect(manifest.name, 'Start the production server and check SITE_URL').toBeTruthy()
  for (let run = 0; run < runs; run++) {
    console.error(`Benchmark ${run + 1}/${runs} (${profileName})`)
    await scenario('home', '/')
    await scenario('resources', '/resources', async (page) => {
      const cold = await timed(() => search(page, 'leetcode', '/resource/leetcode.com'))
      const warm = await timed(() => search(page, 'coursera', '/resource/www.coursera.org'))
      await page.getByRole('searchbox').fill('')
      await page.getByRole('heading', { name: 'Computer Science Resources', exact: true }).waitFor()
      const enable = await timed(async () => {
        await page.getByRole('switch', { name: 'Infinite scroll' }).click()
        await page
          .locator(
            '.virtual-results :is(.card[aria-posinset="1"], .source-stack[data-position="1"])'
          )
          .waitFor()
        await painted(page)
      })
      const scroll = await timed(async () => {
        await page.evaluate(() => window.scrollTo(0, 20000))
        await page.waitForFunction(
          () =>
            Number(
              document.querySelector<HTMLElement>('.virtual-results ul:last-child')?.dataset.index
            ) > 40
        )
        await painted(page)
      })
      return {
        ...(await transfers(page)),
        cold_search_ms: cold,
        warm_search_ms: warm,
        enable_scroll_ms: enable,
        deep_scroll_ms: scroll,
        virtual_cards: await page.locator('.results .card').count()
      }
    })
    await scenario('category', '/resources/interactive')
    await scenario('detail', '/resource/leetcode.com', async (page) => ({
      suggestions_ms: await timed(async () => {
        await page.getByRole('combobox').fill('coursera')
        await page
          .getByRole('option', { name: /coursera/i })
          .first()
          .waitFor()
        await painted(page)
      })
    }))
    await scenario('rss', '/rss', async (page) => {
      const ready = await timed(async () => {
        await page.getByRole('button', { name: 'Load more' }).waitFor()
        await painted(page)
      })
      await page.getByRole('button', { name: 'Load more' }).click()
      await page
        .locator('.feed-results .results > :is(.card[data-post-url], .source-stack, .feed-sponsor)')
        .nth(47)
        .waitFor()
      const firstTwo = await transfers(page)
      record('rss_two_pages', firstTwo)
      const filter = await timed(async () => {
        await page.getByRole('searchbox').fill('missing-post-benchmark-0x21')
        await page.getByText('No matching posts').waitFor()
        await painted(page)
      })
      return { ...(await transfers(page)), ready_after_load_ms: ready, filter_ms: filter }
    })
    await api('resource_page', '/collection-search.json?q=python')
    await api('rss_page', '/rss/search.json?q=python')
    await api('rss_index', '/rss/posts.json')
    await api('agent_search', '/.well-known/search?q=free%20sql')
  }
} finally {
  await browser.close()
}

const metrics = Object.fromEntries(
  [...samples].map(([key, values]) => {
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
    return [key, { median, p95: sorted[Math.ceil(sorted.length * 0.95) - 1], samples: values }]
  })
)
const report = { profile: profileName, runs, url: baseURL, metrics }
const baseline: typeof report | undefined = baselinePath
  ? await Bun.file(baselinePath).json()
  : undefined
if (baseline) expect(baseline.profile, 'Compare the same benchmark profile').toBe(report.profile)
console.table(
  Object.fromEntries(
    Object.entries(metrics).map(([key, value]) => {
      const before = baseline?.metrics[key]?.median
      const delta = before ? ((value.median - before) / before) * 100 : undefined
      return [
        key,
        {
          median: Number(value.median.toFixed(3)),
          p95: Number(value.p95.toFixed(3)),
          ...(delta === undefined ? {} : { change: delta.toFixed(1) + '%' })
        }
      ]
    })
  )
)
if (output) await Bun.write(output, JSON.stringify(report, null, 2) + '\n')
