import type { NextApiRequest, NextApiResponse } from 'next'
import { runtime } from '../../../../shared/runtime/database'
import { current } from '../../../../shared/rss/publication'

// Share a single immutable publication across requests, including clients without gzip.
let cached: { version: string; gzip: Buffer<ArrayBuffer>; plain?: Buffer } | undefined

// App Router strips Content-Encoding. Use the Node response for precompressed files.
export const config = { api: { responseLimit: false, bodyParser: false } }
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return res.status(405).end()
  }
  const db = runtime()
  const publication = current(db)
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'public, no-cache')
  res.setHeader('X-Robots-Tag', 'noindex')
  res.setHeader('X-RSS-Updated', publication.updated)
  res.setHeader('Vary', 'Accept-Encoding')
  if (!publication.count) return res.json([])
  const etag = 'W/"posts-' + publication.version + '"'
  res.setHeader('ETag', etag)
  if (req.headers['if-none-match']?.split(/,\s*/).includes(etag)) return res.status(304).end()
  const gzip = req.headers['accept-encoding']?.split(',').some((s) => {
    const [encoding, quality = '1'] = s
      .trim()
      .toLowerCase()
      .split(/\s*;\s*q=/)
    return encoding === 'gzip' && Number(quality) > 0
  })
  if (cached?.version !== publication.version) {
    const row = db
      ?.query<{ gzip: Uint8Array<ArrayBuffer> }, [string]>(
        'SELECT gzip FROM publications WHERE version=?'
      )
      .get(publication.version)
    if (!row) return res.status(503).end()
    cached = { version: publication.version, gzip: Buffer.from(row.gzip) }
  }
  if (!gzip) cached.plain ??= Buffer.from(Bun.gunzipSync(cached.gzip))
  const data = gzip ? cached.gzip : cached.plain!
  if (gzip) res.setHeader('Content-Encoding', 'gzip')
  res.setHeader('Content-Length', data.length)
  res.end(req.method === 'HEAD' ? undefined : data)
}
