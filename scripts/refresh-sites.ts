import { sites } from './metadata-catalog'
import { domain, download, parseHead, optimizeIcon, fallbackIcon } from './site-preview'
import { brands } from '../app/brands'
import { openMetadata } from '../data/metadata'
import { exportIcons } from './export-icons'

export async function refreshSites(signal?: AbortSignal, concurrency = 12) {
  const rows = await sites()
  const db = openMetadata()
  try {
    const now = Date.now()
    const checks = new Map(
      db
        .query<{ url: string; checked: number }, []>('SELECT url,checked FROM previews')
        .all()
        .map((r) => [r.url, r.checked])
    )
    const icons = new Map(
      db
        .query<{ host: string; id: string }, []>('SELECT host,id FROM icons')
        .all()
        .map((r) => [r.host, r.id])
    )
    const oldIcons = new Map(icons)
    const timeout = () =>
      signal ? AbortSignal.any([signal, AbortSignal.timeout(5500)]) : undefined
    const refresh = Bun.argv.includes('--all')
    const retry = Bun.argv.includes('--missing')
    const groups = new Map<string, Map<string, string>>()
    for (const { url, name } of rows) {
      const host = new URL(url).hostname
      let urls = groups.get(host)
      if (!urls) {
        urls = new Map()
        groups.set(host, urls)
      }
      urls.set(url, name)
    }
    const active = new Set([...groups.values()].flatMap((urls) => [...urls.keys()]))
    const pages = new Map<string, ReturnType<typeof parseHead>['preview'] | undefined>()
    const images = new Map<string, Uint8Array>()
    let fetched = 0
    async function processHost([host, urls]: [string, Map<string, string>]) {
      const brand = brands.has(host.replace(/^www\./, '').split('.')[0])
      let tried = false
      for (const [key, name] of urls) {
        if (signal?.aborted) break
        const checked = checks.get(key)
        if (
          refresh ||
          !checked ||
          (signal && checked < now - 30 * 86400000) ||
          (!brand && retry && !icons.has(host) && !tried)
        ) {
          fetched++
          const url = new URL(key)
          url.protocol = 'https:'
          let links = [new URL('/favicon.ico', url).href]
          try {
            const page = await download(url, false, 3, timeout())
            const head = parseHead(new TextDecoder().decode(page.bytes), page.url, name)
            if (head.blocked) {
              pages.set(key, null)
              icons.delete(host)
              tried = true
              console.warn('Suppressed unrelated preview for', host)
              continue
            }
            pages.set(key, head.preview)
            links = head.links
          } catch {
            if (signal?.aborted) break
            pages.set(key, undefined)
          }
          if (
            !brand &&
            !tried &&
            (!icons.has(host) || refresh || (checked && checked < now - 30 * 86400000))
          ) {
            tried = true
            links.push(new URL('/apple-touch-icon.png', url).href)
            const root = domain(url)
            for (const candidate of new Set([host, root])) {
              if (!candidate) continue
              const fallback = fallbackIcon(candidate)
              if (fallback) links.push(fallback)
            }
            for (const link of links) {
              if (signal?.aborted) {
                pages.delete(key)
                break
              }
              try {
                const { bytes } = await download(new URL(link), true, 3, timeout())
                const webp = await optimizeIcon(bytes)
                const id = Bun.SHA256.hash(webp, 'hex').slice(0, 20)
                images.set(id, webp)
                icons.set(host, id)
                break
              } catch {
                /* Fall through to the next icon or the local monogram. */
              }
            }
          }
        }
      }
      if (brand) icons.delete(host)
    }
    const jobs = [...groups.entries()]
      .map(([host, urls]) => ({
        host,
        urls,
        last: Math.min(...[...urls.keys()].map((url) => checks.get(url) ?? 0))
      }))
      .sort((a, b) => a.last - b.last)
      .values()
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        for (const { host, urls } of jobs) {
          if (signal?.aborted) break
          await processHost([host, urls])
        }
      })
    )
    const removed = [...checks.keys()].filter((url) => !active.has(url))
    const iconChange = [...oldIcons].some(
      ([host, id]) => !groups.has(host) || icons.get(host) !== id
    )
    if (!pages.size && !removed.length && !images.size && !iconChange) return false
    db.transaction(() => {
      for (const url of removed) db.query('DELETE FROM previews WHERE url=?').run(url)
      for (const [url, preview] of pages) {
        db.query(`INSERT INTO previews VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET
      preview=CASE WHEN ? THEN excluded.preview ELSE previews.preview END,checked=excluded.checked`).run(
          url,
          preview ? JSON.stringify(preview) : null,
          preview === undefined ? now - 29 * 86400000 : now,
          preview !== undefined ? 1 : 0
        )
      }
      for (const [id, bytes] of images)
        db.query('INSERT OR IGNORE INTO images VALUES(?,?)').run(id, bytes)
      db.run('DELETE FROM icons')
      for (const [host, id] of icons)
        if (groups.has(host)) db.query('INSERT INTO icons VALUES(?,?)').run(host, id)
      db.run('DELETE FROM images WHERE id NOT IN (SELECT id FROM icons)')
    })()
    console.log(
      'Site previews',
      fetched,
      'requests,',
      pages.size,
      'completed,',
      images.size,
      'icons downloaded'
    )
    return true
  } finally {
    db.close()
  }
}
if (import.meta.main) {
  await refreshSites()
  exportIcons()
}
