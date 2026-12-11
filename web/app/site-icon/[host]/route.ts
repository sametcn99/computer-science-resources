import { conditional } from '../../api/v1/conditional'
import { iconFor } from '../../live-metadata'

export async function GET(request: Request, { params }: { params: Promise<{ host: string }> }) {
  const { host } = await params
  if (!/^[a-z0-9.-]{1,253}$/.test(host)) return new Response(null, { status: 400 })
  const icon = iconFor(host)
  if (icon) {
    const { id, webp } = icon
    const headers = {
      'Cache-Control': 'public, max-age=3600',
      'Content-Type': 'image/webp',
      ETag: '"' + id + '"'
    }
    if (request.headers.get('if-none-match') === headers.ETag)
      return new Response(null, { status: 304, headers })
    return new Response(Buffer.from(webp), { headers })
  }
  const initial = host
    .replace(/^www\./, '')
    .charAt(0)
    .toUpperCase()
  return conditional(
    request,
    new Response(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#193331"/><text x="16" y="22" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="17" fill="#77d7ca">${initial}</text></svg>`,
      { headers: { 'Content-Type': 'image/svg+xml' } }
    ),
    'public, max-age=3600'
  )
}
