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
  if (prefersMarkdown(request.headers.get('accept') ?? '') && !request.headers.has('rsc')) {
    url.pathname = '/markdown' + (url.pathname === '/' ? '' : url.pathname)
    return NextResponse.rewrite(url)
  }
  return NextResponse.next()
}
export const config = { matcher: ['/', '/resources/:path*', '/resource/:slug'] }
