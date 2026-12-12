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
  const legacyArchive =
    url.pathname === '/' &&
    ['q', 'price', 'saved', 'sort', 'page'].some((key) => url.searchParams.has(key))
  if (legacyArchive) url.pathname = '/resources'
  // Older unfiltered links used a query even when a numbered document exists.
  const page = url.searchParams.get('page')
  if (
    page &&
    /^[1-9]\d{0,5}$/.test(page) &&
    !url.pathname.startsWith('/resource/') &&
    !/\/page\/\d+$/.test(url.pathname) &&
    !['q', 'price', 'saved', 'sort'].some((key) => url.searchParams.has(key))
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
    return NextResponse.next()
  }
  const publicSite = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
  if (request.headers.get('host') === publicSite.host) {
    publicSite.pathname = url.pathname
    publicSite.search = url.search
    return NextResponse.redirect(publicSite, 308)
  }
  return NextResponse.redirect(url, 308)
}
export const config = { matcher: ['/', '/resources/:path*', '/resource/:slug'] }
