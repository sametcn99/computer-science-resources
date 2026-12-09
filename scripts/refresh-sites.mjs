import { readCatalog } from '../data/catalog.ts'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises'
import { domain, download, parseHead, optimizeIcon, fallbackIcon } from './site-preview.mjs'
import { brands } from '../app/brands.ts'

const output = new URL('../data/sites.json', import.meta.url)
const dir = new URL('../public/favicons/', import.meta.url)
const categories = readCatalog()
const old = JSON.parse(await readFile(output, 'utf8'))
const refresh = process.argv.includes('--all')
const retry = process.argv.includes('--missing')
const groups = new Map()
for (const c of categories)
  for (const t of c.subcategories)
    for (const { url, name } of t.resources) {
      const host = new URL(url).hostname
      if (!groups.has(host)) groups.set(host, new Map())
      groups.get(host).set(url, name)
    }
await mkdir(dir, { recursive: true })
const existing = new Set(await readdir(dir))
const pages = new Map(),
  icons = new Map()
let fetched = 0
async function processHost([host, urls]) {
  const brand = brands.has(host.replace(/^www\./, '').split('.')[0])
  const previous = old.icons[host]
  let icon = existing.has(previous + '.webp') ? previous : undefined
  let tried = false
  for (const [key, name] of urls) {
    let preview = old.pages[key] ?? null
    if (
      refresh ||
      !Object.hasOwn(old.pages, key) ||
      (!brand && (previous || retry) && !icon && !tried)
    ) {
      fetched++
      const url = new URL(key)
      url.protocol = 'https:'
      let links = [new URL('/favicon.ico', url).href]
      try {
        const page = await download(url)
        const head = parseHead(page.bytes.toString(), page.url, name)
        if (head.blocked) {
          pages.set(key, null)
          icon = undefined
          tried = true
          console.warn('Suppressed unrelated preview for', host)
          continue
        }
        preview = head.preview
        links = head.links
      } catch {
        /* Keep the last usable preview on failures. */
      }
      if (!brand && !tried && (!icon || refresh)) {
        tried = true
        links.push(new URL('/apple-touch-icon.png', url).href)
        const root = domain(url)
        for (const candidate of new Set([host, root])) {
          if (!candidate) continue
          const fallback = fallbackIcon(candidate)
          if (fallback) links.push(fallback)
        }
        for (const link of links) {
          try {
            const { bytes } = await download(new URL(link), true)
            const webp = await optimizeIcon(bytes)
            const id = createHash('sha256').update(webp).digest('hex').slice(0, 20)
            await writeFile(new URL(id + '.webp', dir), webp)
            icon = id
            break
          } catch {
            /* Fall through to the next icon or the local monogram. */
          }
        }
      }
    }
    pages.set(key, preview)
  }
  if (icon && !brand) icons.set(host, icon)
}
const jobs = groups.entries()
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (const job of jobs) await processHost(job)
  })
)
const sorted = (map) => Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b, 'en')))
const snapshot = { icons: sorted(icons), pages: sorted(pages) }
const json = JSON.stringify(snapshot, null, 2) + '\n'
if (json !== (await readFile(output, 'utf8'))) await writeFile(output, json)
const used = new Set(icons.values())
for (const file of existing)
  if (/^[a-f0-9]{20}\.webp$/.test(file) && !used.has(file.slice(0, 20)))
    await unlink(new URL(file, dir))
console.log(
  'Site previews:',
  fetched,
  'pages checked,',
  [...pages.values()].filter(Boolean).length,
  'titles,',
  icons.size,
  'hosts with local favicons.'
)
