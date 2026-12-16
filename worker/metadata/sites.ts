import { RobotsDenied } from '../robots'
import { startCrawler } from '../crawler-state'
import type { Database } from 'bun:sqlite'
import { sites } from '../catalog'
import { discover } from '../rss/feeds'
import { domain, download, parseHead, optimizeIcon, fallbackIcon } from './preview'
import { finish, seedJobs, type Job, type Site } from './schedule'
import { openRuntime } from '../runtime'

export async function refreshSites(
  db: Database,
  catalog: ReturnType<typeof seedJobs>,
  signal?: AbortSignal,
  concurrency = 12,
  fetcher = download
) {
  const now = Date.now()
  const jobs = db
    .query<Job, [number]>(
      "SELECT kind,target,due,failures FROM jobs WHERE kind IN ('preview','favicon') AND due<=? ORDER BY due,kind"
    )
    .all(now)
  const groups = new Map<string, { icon?: Job; pages: Job[] }>()
  for (const job of jobs) {
    const host = job.kind === 'favicon' ? job.target : new URL(job.target).hostname
    let group = groups.get(host)
    if (!group) {
      group = { pages: [] }
      groups.set(host, group)
    }
    if (job.kind === 'favicon') group.icon = job
    else group.pages.push(job)
  }
  const timeout = () => (signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : undefined)
  let attempts = 0,
    failures = 0,
    downloaded = 0
  async function visit(site: Site, page?: Job, icon?: Job) {
    const url = new URL(site.url)
    url.protocol = 'https:'
    let links = [new URL('/favicon.ico', url).href]
    let blocked = false
    let hints: string[] = []
    let pageError: unknown
    let preview: ReturnType<typeof parseHead>['preview'] | undefined
    try {
      const html = await fetcher(url, false, 3, timeout())
      const text = new TextDecoder().decode(html.bytes)
      const head = parseHead(text, html.url, site.name)
      blocked = !!head.blocked
      preview = head.preview
      links = head.links
      if (page && !blocked) hints = discover(text, html.url, html.linkHeader)
    } catch (error) {
      if (signal?.aborted) return
      pageError = error
    }
    if (page) {
      attempts++
      if (pageError) failures++
      db.transaction(() => {
        db.query(`INSERT INTO previews VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET
        preview=CASE WHEN ? THEN excluded.preview ELSE previews.preview END,checked=excluded.checked`).run(
          site.url,
          preview ? JSON.stringify(preview) : null,
          now,
          preview === undefined ? 0 : 1
        )
        if (hints.length) {
          // Share candidates with the RSS loop without shortening a publisher's backoff.
          const queued = db
            .query(`INSERT INTO rss_discovery(source,hints)
            SELECT url,? FROM sources WHERE url=? AND feed IS NULL
            ON CONFLICT(source) DO UPDATE SET hints=excluded.hints
            WHERE failures=0 AND hints IS NOT excluded.hints`)
            .run(JSON.stringify(hints), site.url)
          if (queued.changes) db.run('UPDATE sources SET discovery=0 WHERE url=?', [site.url])
        }
        finish(db, page, now, pageError)
      })()
    }
    if (blocked) {
      db.query('DELETE FROM icons WHERE host=?').run(url.hostname)
      if (icon) {
        attempts++
        finish(db, icon, now)
      }
      return
    }
    if (!icon || signal?.aborted) return
    if (pageError instanceof RobotsDenied && pageError.allPreviews) {
      attempts++
      failures++
      finish(db, icon, now, pageError)
      return
    }
    links.push(new URL('/apple-touch-icon.png', url).href)
    for (const candidate of new Set([url.hostname, domain(url)])) {
      const fallback = candidate && fallbackIcon(candidate)
      if (fallback) links.push(fallback)
    }
    for (const link of new Set(links)) {
      if (signal?.aborted) return
      let webp: Uint8Array
      try {
        const { bytes } = await fetcher(new URL(link), true, 3, timeout())
        webp = await optimizeIcon(bytes)
      } catch {
        continue
      }
      const id = Bun.SHA256.hash(webp, 'hex').slice(0, 20)
      db.transaction(() => {
        db.query('INSERT OR IGNORE INTO images VALUES(?,?)').run(id, webp)
        db.query('INSERT OR REPLACE INTO icons VALUES(?,?)').run(url.hostname, id)
        finish(db, icon, now)
      })()
      attempts++
      downloaded++
      return
    }
    if (!signal?.aborted) {
      attempts++
      failures++
      finish(db, icon, now, pageError ?? Error('Missing icon'))
    }
  }
  const queue = [...groups.entries()].values()
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (const [host, { pages, icon }] of queue) {
        if (signal?.aborted) break
        if (!pages.length) await visit(catalog.hosts.get(host)!, undefined, icon)
        for (const [index, page] of pages.entries()) {
          if (signal?.aborted) break
          await visit(catalog.pages.get(page.target)!, page, index === 0 ? icon : undefined)
        }
      }
    })
  )
  if (attempts) db.run('DELETE FROM images WHERE id NOT IN (SELECT id FROM icons)')
  return { attempts, failures, downloaded }
}
if (import.meta.main) {
  const db = openRuntime()
  startCrawler(db)
  try {
    const catalog = seedJobs(db, await sites())
    if (Bun.argv.includes('--all'))
      db.run("UPDATE jobs SET due=0 WHERE kind IN ('preview','favicon')")
    else if (Bun.argv.includes('--missing'))
      db.run(
        "UPDATE jobs SET due=0 WHERE kind='favicon' AND target NOT IN (SELECT host FROM icons)"
      )
    console.log(await refreshSites(db, catalog))
  } finally {
    db.close()
  }
}
