import { observe } from './app/metrics/requests'
import { expired } from './app/rss/expired'
import { NextResponse, type NextRequest } from 'next/server'

function prefersMarkdown(accept: string) {
  const types = accept
    .toLowerCase()
    .split(',')
    .map((item) => {
      const [type, ...params] = item.trim().split(';')
      const quality = params.find((p) => p.trim().startsWith('q='))
      return { type: type.trim(), q: quality ? Number(quality.split('=')[1]) : 1 }
    })
  const md = types.find((t) => t.type === 'text/markdown')
  const html = types.find((t) => t.type === 'text/html')
  return (
    md &&
    md.q > 0 &&
    (!html || md.q > html.q || (md.q === html.q && types.indexOf(md) < types.indexOf(html)))
  )
}
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone()
  if (url.pathname === '/health/live' || url.pathname === '/health/ready')
    return NextResponse.next()
  if (!prefersMarkdown(request.headers.get('accept') ?? '') || request.headers.has('rsc'))
    observe(request, url.pathname)
  if (url.pathname.startsWith('/api/') || url.pathname === '/mcp') return NextResponse.next()
  if (url.pathname === '/rss' || url.pathname.startsWith('/rss/post/')) {
    const gone = expired(url.pathname.split('/')[3] ?? '')
    if (gone) return gone
    const nonce = btoa(crypto.randomUUID())
    const dev = process.env.NODE_ENV === 'development'
    const policy = [
      "default-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "frame-src 'none'",
      "form-action 'self'",
      "img-src 'self' data: blob: https://avatars.githubusercontent.com",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ''),
      "script-src-attr 'none'",
      "connect-src 'self' " + (process.env.CSBUDDY_TRACKER_ORIGIN ?? '') + (dev ? ' ws: wss:' : '')
    ].join('; ')
    const headers = new Headers(request.headers)
    headers.set('Content-Security-Policy', policy)
    const response = NextResponse.next({ request: { headers } })
    response.headers.set('Content-Security-Policy', policy)
    response.headers.set('Referrer-Policy', 'no-referrer')
    // Keep the DOM identical to React's first render, including emails in publisher excerpts.
    response.headers.set('Cache-Control', 'private, no-store, no-transform')
    return response
  }
  const legacyArchive =
    url.pathname === '/' &&
    ['q', 'price', 'saved', 'tag', 'sort', 'page'].some((key) => url.searchParams.has(key))
  if (legacyArchive) url.pathname = '/resources'
  // Older unfiltered links used a query even when a numbered document exists.
  const page = url.searchParams.get('page')
  if (
    page &&
    /^[1-9]\d{0,5}$/.test(page) &&
    !url.pathname.startsWith('/resource/') &&
    !/\/page\/\d+$/.test(url.pathname) &&
    !['q', 'price', 'saved', 'tag', 'sort'].some((key) => url.searchParams.has(key))
  ) {
    url.searchParams.delete('page')
    if (page !== '1')
      url.pathname = (url.pathname === '/' ? '/resources' : url.pathname) + '/page/' + page
  } else if (!legacyArchive) {
    if (prefersMarkdown(request.headers.get('accept') ?? '') && !request.headers.has('rsc')) {
      url.pathname =
        '/markdown' + (url.pathname === '/' || url.pathname === '/resources' ? '' : url.pathname)
      return NextResponse.rewrite(url)
    }
    if (url.pathname === '/resources' || url.pathname.startsWith('/resources/')) {
      const params = url.searchParams
      const personal =
        params.has('tag') ||
        !!params.get('q')?.trim() ||
        (params.get('saved') === '1' && /^\/resources(?:\/page\/\d+)?$/.test(url.pathname))
      if (personal || ['1', '2', '3'].includes(params.get('sort') ?? '') || params.get('price')) {
        url.pathname = '/filtered' + url.pathname
        params.set('__private', personal ? '1' : '0')
        const response = NextResponse.rewrite(url)
        if (personal) response.headers.set('X-Robots-Tag', 'noindex, follow')
        response.headers.set('Cache-Control', 'private, no-store')
        return response
      }
    }
    const response = NextResponse.next()
    response.headers.set('CDN-Cache-Control', 'no-store')
    response.headers.append('Vary', 'Accept')
    return response
  }
  const publicSite = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
  if (request.headers.get('host') === publicSite.host) {
    publicSite.pathname = url.pathname
    publicSite.search = url.search
    return NextResponse.redirect(publicSite, 308)
  }
  return NextResponse.redirect(url, 308)
}
export const config = {
  matcher: [
    '/api/v1/:path*',
    '/api/v2/:path*',
    '/api/webmcp',
    '/mcp',
    '/',
    '/profile',
    '/analytics',
    '/about',
    '/docs/:path*',
    '/agents',
    '/bot',
    '/copyright',
    '/privacy',
    '/publishers',
    '/sponsor',
    '/stats',
    '/terms',
    '/notices',
    '/rss',
    '/rss/post/:id',
    '/resources/:path*',
    '/resource/:slug'
  ]
}
