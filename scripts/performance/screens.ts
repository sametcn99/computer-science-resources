import { chromium } from 'playwright'
import { options } from './common'

const { base, output } = options('screens', 1)
const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] })
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      baseURL: base,
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: 'reduce'
    })
    page.setDefaultTimeout(10000)
    async function capture(name: string) {
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise(requestAnimationFrame)
      })
      const result = await page.evaluate(async () => {
        const registry = (
          document as Document & { modelContext?: { getTools(): Promise<{ name: string }[]> } }
        ).modelContext
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          tools: (await registry?.getTools())?.map((t) => t.name)
        }
      })
      console.log(width, name, JSON.stringify(result))
      await page.screenshot({ path: output + '/' + width + '-' + name + '.png' })
    }
    for (const [name, path, selector] of [
      ['home', '/', 'main h1'],
      ['resources', '/resources', '.pagination input'],
      ['empty', '/resources?q=beginner+SQL+joins+lab', '.empty'],
      ['detail', '/resource/leetcode.com', '.profile h1'],
      ['saved', '/resources?saved=1', '.empty'],
      ['rss', '/rss', '.rss-more'],
      ['agents', '/agents', '#tools']
    ]) {
      await page.goto(path)
      await page.locator(selector).first().waitFor()
      await capture(name)
      if (name === 'saved') {
        await page.getByRole('button', { name: 'Import & export' }).click()
        await page.getByRole('dialog').waitFor()
        await capture('import')
        await page.keyboard.press('Escape')
      }
      if (name === 'resources') {
        await page.locator('.header-search').getByRole('link', { name: 'Agents' }).click()
        await page.waitForURL('**/agents')
        await page.locator('#prompts').scrollIntoViewIfNeeded()
        await capture('prompt')
      }
    }
    await page.close()
  }
} finally {
  await browser.close()
}
