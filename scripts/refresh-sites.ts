import { readCatalog } from '../data/catalog'
import { domain, download, parseHead, optimizeIcon, fallbackIcon } from './site-preview'
import { brands } from '../app/brands'

const output = new URL('../data/sites.json', import.meta.url)
const dir = new URL('../public/favicons/', import.meta.url)
const categories = await readCatalog()
const previousJson = await Bun.file(output).text()
const old = JSON.parse(previousJson) as {
  icons: Record<string, string | undefined>
  pages: Record<string, ReturnType<typeof parseHead>['preview']>
}
const refresh = Bun.argv.includes('--all')
const retry = Bun.argv.includes('--missing')
const groups = new Map<string, Map<string, string>>()
for (const c of categories)
  for (const t of c.subcategories)
    for (const { url, name } of t.resources) {
      const host = new URL(url).hostname
      let urls = groups.get(host)
      if (!urls) {
        urls = new Map()
        groups.set(host, urls)
      }
      urls.set(url, name)
    }
const existing = new Set<string>()
try {
  for await (const file of new Bun.Glob('*.webp').scan(Bun.fileURLToPath(dir))) existing.add(file)
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}
const pages = new Map<string, ReturnType<typeof parseHead>['preview']>(),
  icons = new Map<string, string>()
let fetched = 0
async function processHost([host, urls]: [string, Map<string, string>]) {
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
        const head = parseHead(new TextDecoder().decode(page.bytes), page.url, name)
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
            const id = Bun.SHA256.hash(webp, 'hex').slice(0, 20)
            await Bun.write(new URL(id + '.webp', dir), webp)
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
const sorted = <T>(map: Map<string, T>) =>
  Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b, 'en')))
const snapshot = { icons: sorted(icons), pages: sorted(pages) }
const json = JSON.stringify(snapshot, null, 2) + '\n'
if (json !== previousJson) await Bun.write(output, json)
const used = new Set(icons.values())
for (const file of existing)
  if (/^[a-f0-9]{20}\.webp$/.test(file) && !used.has(file.slice(0, 20)))
    await Bun.file(new URL(file, dir)).delete()
console.log(
  'Site previews:',
  fetched,
  'pages checked,',
  [...pages.values()].filter(Boolean).length,
  'titles,',
  icons.size,
  'hosts with local favicons.'
)
