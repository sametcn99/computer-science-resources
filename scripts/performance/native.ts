import { chromium } from 'playwright'
import { options, save, snapshot, summary } from './common'
const { base, output, runs } = options('native', 20)
const before = await snapshot(base)
const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] })
const results: Record<string, unknown> = {}
try {
  const page = await browser.newPage({ baseURL: base, reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  for (const path of ['/', '/resource/leetcode.com']) {
    await page.goto(path)
    const probes: [string, object][] = [
      ['list_resource_categories', {}],
      ['get_resource_details_batch', { slugs: ['sqlbolt.com', 'sql-practice.com'] }],
      ['get_rss_facets', {}],
      ['browse_collection', { query: 'free sql' }],
      ['get_resource_details', { slug: 'leetcode.com' }],
      ['find_related_resources', { slug: 'leetcode.com' }],
      ['list_rss_sources', { query: 'The New Stack' }],
      ['search_rss_posts', { query: 'python' }],
      ['search_resources', { q: 'free sql' }]
    ]
    // Hydration can replace the initial registry. Wait for the actual tools before warm-up.
    await page.waitForFunction(
      async (names) => {
        const registry = (
          document as Document & { modelContext?: { getTools(): Promise<{ name: string }[]> } }
        ).modelContext
        if (!registry) return false
        const tools = await registry.getTools()
        return names.every((name) => tools.some((tool) => tool.name === name))
      },
      probes.map(([name]) => name)
    )
    for (const [name, input] of probes) {
      if (path !== '/' && name !== 'search_resources') continue
      const samples = []
      for (let i = 0; i <= runs; i++) {
        const item = await page.evaluate(
          async ({ name, input, warmup }) => {
            type Tool = { name: string }
            const context = (
              document as Document & {
                modelContext: {
                  getTools(): Promise<Tool[]>
                  executeTool(tool: Tool, input: object): Promise<string>
                }
              }
            ).modelContext
            const discover = async () =>
              (await context.getTools()).find((tool) => tool.name === name)
            let tool = await discover()
            const deadline = performance.now() + 10000
            while (!tool && warmup && performance.now() < deadline) {
              await new Promise(requestAnimationFrame)
              tool = await discover()
            }
            if (!tool) throw Error('Missing ' + name)
            const start = performance.now()
            const raw = await context.executeTool(tool, input)
            const ms = performance.now() - start
            const parsed = raw.startsWith('{') ? JSON.parse(raw) : undefined
            if (parsed?.error || !raw.length || (!parsed && !raw.includes('[Details]')))
              throw Error('Unexpected result for ' + name + ' ' + raw.slice(0, 100))
            return {
              ms,
              bytes: new TextEncoder().encode(raw).length,
              format: parsed ? Object.keys(parsed).join(',') : 'text',
              calls: 1
            }
          },
          { name, input, warmup: i === 0 }
        )
        if (i) samples.push(item)
      }
      const time = summary(samples.map((s) => s.ms))
      results[path + ' ' + name] = { samples, time }
      console.log(path, name, time.p50, time.p95, samples[0].format)
    }
  }
} finally {
  await browser.close()
}
await save(output, base, before, { runs, chromium: browser.version(), results })
