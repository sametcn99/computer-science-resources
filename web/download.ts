import type { NextApiRequest, NextApiResponse } from 'next'

// The App Router strips Content-Encoding. Serve the build artifact through
// the Node response just like the precompressed RSS publication.
function encoding(header = '') {
  const weights = new Map<string, number>()
  for (const part of header.toLowerCase().split(',')) {
    const [name, q = '1'] = part.trim().split(/\s*;\s*q\s*=\s*/)
    const value = Number(q)
    weights.set(name, value >= 0 && value <= 1 ? value : 0)
  }
  const gzip = weights.get('gzip') ?? weights.get('*') ?? 0
  const identity = weights.get('identity') ?? (weights.get('*') === 0 ? 0 : undefined)
  if (gzip > 0 && gzip >= (identity ?? 0)) return 'gzip'
  return identity === 0 ? null : 'identity'
}

export function download(name: 'scalar.js' | 'llms-full.txt', type: string) {
  async function load() {
    const gzip = Buffer.from(await Bun.file('.search/' + name + '.gz').bytes())
    const etag = 'W/"' + Bun.SHA256.hash(gzip, 'hex') + '"'
    let plain: Buffer | undefined
    return { gzip, etag, plain: () => (plain ??= Buffer.from(Bun.gunzipSync(gzip))) }
  }
  let cached: ReturnType<typeof load> | undefined
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD, OPTIONS')
      if (req.method === 'OPTIONS') return res.status(204).end()
      return res.status(405).end()
    }
    res.setHeader('Vary', 'Accept-Encoding')
    const format = encoding(req.headers['accept-encoding'])
    if (!format) return res.status(406).end()
    cached ??= load().catch((error) => {
      cached = undefined
      throw error
    })
    const file = await cached
    res.setHeader('Content-Type', type + '; charset=utf-8')
    res.setHeader('Cache-Control', 'public, no-cache, no-transform')
    res.setHeader('ETag', file.etag)
    const tags = req.headers['if-none-match']?.split(/,\s*/)
    if (tags?.some((tag) => tag === '*' || tag.replace(/^W\//, '') === file.etag.slice(2)))
      return res.status(304).end()
    const data = format === 'gzip' ? file.gzip : file.plain()
    if (format === 'gzip') res.setHeader('Content-Encoding', 'gzip')
    res.setHeader('Content-Length', data.length)
    res.end(req.method === 'HEAD' ? undefined : data)
  }
}
