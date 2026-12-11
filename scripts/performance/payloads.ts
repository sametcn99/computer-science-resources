import { options, save, snapshot } from './common'
import type { Post } from '../../shared/rss/posts'
const { base, output } = options('payloads', 1)
const before = await snapshot(base)
async function get(path: string) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  })
  if (!response.ok) throw Error(path + ' ' + response.status)
  return response.json()
}
function size(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  return { bytes: bytes.length, gzip: Bun.gzipSync(bytes, { level: 6 }).length }
}
const posts: Post[] = await get('/rss/posts.json')
const cutoff = Date.parse(before.rss.updated) - 30 * 86400000
const undated = posts.filter((p) => !p.published).length
const older = posts.filter((p) => p.published && Date.parse(p.published) < cutoff).length
const keys: [number, string, string][] = await get('/rss/search.json?stack=1&mode=keys')
const catalog: [number, string][] = await get(
  '/collection-search.json?mode=keys' + (before.rank ? '&rank=' + before.rank : '')
)
const sources = new Map<string, number>()
const hashes = new Map<string, string>()
// Estimate an alternative public key format without changing client or server.
function digest(url: string) {
  const hash = Bun.SHA256.hash(url, 'base64url').slice(0, 16)
  if (hashes.has(hash) && hashes.get(hash) !== url) throw Error('Digest collision')
  hashes.set(hash, url)
  return hash
}
const compact = keys.map(([id, url, source]) => {
  if (!sources.has(source)) sources.set(source, sources.size)
  return [id, digest(url), sources.get(source)]
})
const compactCatalog = catalog.map(([id, url]) => [id, digest(url)])
const first = await get('/rss/search.json?stack=1')
const candidates = {
  catalog: size(catalog),
  catalogDigest: size(compactCatalog),
  rss: size(keys),
  rssDigest: size(compact),
  rssWindow96: size(compact.slice(0, 96)),
  rssFirst: size(first),
  rssExport: size(posts)
}
const stats = {
  undated,
  older,
  withinWindow: posts.length - undated - older,
  publishers: sources.size,
  firstPageRows: first.rows.length,
  uniqueUrls: hashes.size
}
console.log({ stats, candidates })
await save(output, base, before, { stats, candidates })
