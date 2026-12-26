import { origin } from '../shared'
export const dynamic = 'force-dynamic'
export function GET() {
  const agents = ['*', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot', 'Bingbot']
  const groups = agents.map(
    (name) => `User-agent: ${name}
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /`
  )
  return new Response(
    groups.join('\n\n') +
      '\n\nSitemap: ' +
      origin +
      '/sitemap.xml\nSitemap: ' +
      origin +
      '/rss/sitemap.xml\n',
    {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'CDN-Cache-Control': 'no-store'
      }
    }
  )
}
