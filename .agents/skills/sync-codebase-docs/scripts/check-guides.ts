import { resolve } from 'node:path'
import { repo } from '../../../../web/app/shared'
import { renderGuide } from '../../../../web/app/docs/render'

const root = resolve(import.meta.dir, '../../../..')
process.chdir(resolve(root, 'web'))
const { documents } = await import('../../../../web/app/docs/catalog')
const guides = documents()
const anchors = new Map<string, Set<string>>()
const links: { from: string; href: string }[] = []
let failures = 0
let diagrams = 0
const error = (page: string, reason: string) => {
  failures++
  console.error(page, reason)
}
if (!guides.length) error('/docs', 'No guides discovered')
for (const guide of guides) {
  const ids = new Set<string>()
  anchors.set(guide.path, ids)
  let titles = 0
  try {
    const { blocks } = renderGuide(guide, guides)
    for (const block of blocks) {
      if (block.image) {
        diagrams++
        continue
      }
      new HTMLRewriter()
        .on('h1', {
          element() {
            titles++
          }
        })
        .on('[id]', {
          element(el) {
            const id = el.getAttribute('id')!
            if (ids.has(id)) error(guide.path, 'Duplicate ID #' + id)
            ids.add(id)
          }
        })
        .on('a[href]', {
          element(el) {
            links.push({ from: guide.path, href: el.getAttribute('href')! })
          }
        })
        .transform(block.html ?? '')
    }
    if (titles !== 1) error(guide.path, 'Expected one H1, found ' + titles)
  } catch (cause) {
    error(guide.path, String(cause))
  }
}
let checked = 0
for (const { from, href } of links) {
  try {
    // Missing relative Markdown targets fall back to repository links in renderGuide.
    const local = href.startsWith(repo + '/blob/main/docs/')
      ? href.slice((repo + '/blob/main').length)
      : href
    const target = new URL(local, 'https://docs.invalid' + from)
    if (local !== href && !target.pathname.endsWith('.md')) continue
    if (target.pathname === '/docs/') continue
    target.pathname = target.pathname.replace(/\.md$/, '')
    if (target.origin !== 'https://docs.invalid' || !target.pathname.startsWith('/docs/')) continue
    checked++
    const ids = anchors.get(target.pathname)
    if (!ids) error(from, 'Missing guide ' + href)
    else if (target.hash && !ids.has(decodeURIComponent(target.hash.slice(1))))
      error(from, 'Missing anchor ' + href)
  } catch {
    error(from, 'Invalid href ' + href)
  }
}
console.log({ guides: guides.length, diagrams, checked, failures })
if (failures) process.exitCode = 1
