import { mkdtemp } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:3000')
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) ||
  !['http:', 'https:'].includes(base.protocol) ||
  base.username ||
  base.password
)
  throw Error('Use a local CSBuddy server')
const paths = process.argv.slice(2)
if (!paths.length) paths.push('/', '/resources', '/rss', '/docs', '/about')
const axe = Bun.file('.cache/a11y/node_modules/axe-core/axe.min.js')
if (!(await axe.exists()))
  throw Error(
    'Install axe-core in .cache/a11y as described in .agents/skills/fix-accessibility/SKILL.md'
  )
const source = await axe.text()
const dir = await mkdtemp('.cache/a11y/run-')
console.log(dir)
const browser = await chromium.launch()
try {
  for (const path of paths) {
    const url = new URL(path, base)
    if (url.origin !== base.origin || url.username || url.password)
      throw Error('Expected a local path')
    for (const width of [1280, 320]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        reducedMotion: width === 320 ? 'reduce' : 'no-preference',
        hasTouch: width === 320
      })
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (msg) => {
        if (msg.type() === 'error' && /refused to apply style|stylesheet/i.test(msg.text()))
          errors.push(msg.text())
      })
      try {
        const response = await page.goto(url.href, { timeout: 60000 })
        if (!response?.ok() || new URL(page.url()).origin !== base.origin)
          throw Error('Unexpected navigation: ' + response?.status())
        await page.locator('body').waitFor()
        await page.evaluate(async () => {
          await document.fonts.ready
        })
        if (
          errors.length ||
          !(await page.evaluate(() =>
            Array.from(document.styleSheets).some(
              (s) => s.href || s.ownerNode?.textContent?.includes('tailwind')
            )
          ))
        )
          throw Error('Check page assets and runtime before auditing: ' + errors.join(' '))
        await page.evaluate(source)
        const results = await page.evaluate<{
          violations: unknown[]
          incomplete: unknown[]
          overflow: number
        }>(`(async () => {
const {violations,incomplete,testEngine}=await window.axe.run({
runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']},
resultTypes:['violations','incomplete']
})
const simplify=({id,impact,tags,help,helpUrl,nodes})=>({id,impact,tags,help,helpUrl,nodes:nodes.map(({target,failureSummary})=>({target,failureSummary}))})
return {testEngine,violations:violations.map(simplify),incomplete:incomplete.map(simplify),overflow:document.documentElement.scrollWidth-innerWidth}
})()`)
        const report = { url: page.url(), width, errors, ...results }
        const file = dir + '/' + paths.indexOf(path) + '-' + width + '.json'
        await Bun.write(file, JSON.stringify(report, null, 2))
        console.log(
          file,
          path,
          'violations',
          results.violations.length,
          'review',
          results.incomplete.length,
          'overflow',
          results.overflow,
          'errors',
          errors.length
        )
      } catch (error) {
        console.error(path, width, error)
        process.exitCode = 1
      } finally {
        await page.close()
      }
    }
  }
} finally {
  await browser.close()
}
