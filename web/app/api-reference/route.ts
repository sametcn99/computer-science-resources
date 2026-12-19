import { ApiReference } from '@scalar/nextjs-api-reference'
import { origin, siteLogoPath, siteName } from '../shared'
import { apiCard, socialImages } from '../social'

export const dynamic = 'force-static'
const reference = ApiReference(
  {
    pageTitle: apiCard.title,
    url: '/openapi.json',
    cdn: '/api-reference/scalar.js',
    theme: 'default',
    customCss: `
      .light-mode {
        --scalar-background-accent: #0000000d;
        --scalar-color-3: #626262;
      }
      .dark-mode {
        --scalar-background-1: #000;
        --scalar-background-2: #141414;
        --scalar-background-3: #222;
        --scalar-background-accent: #ffffff1a;
        --scalar-color-1: #f5f5f5;
        --scalar-color-3: #a0a0a0;
      }
      .light-mode,
      .dark-mode {
        --scalar-color-accent: var(--scalar-color-1);
        --scalar-color-blue: var(--scalar-color-2);
        --scalar-color-green: var(--scalar-color-1);
        --scalar-color-orange: var(--scalar-color-3);
        --scalar-color-purple: var(--scalar-color-1);
        --scalar-color-query: var(--scalar-color-2);
        --scalar-color-red: var(--scalar-color-1);
        --scalar-color-yellow: var(--scalar-color-2);
      }
    `,
    layout: 'modern',
    darkMode: true,
    servers: [{ url: '/', description: 'Current CSBuddy instance' }],
    showDeveloperTools: 'never',
    onRequestBuilt: ({ request }) => {
      if (new URL(request.url).pathname === '/mcp')
        request.headers.set('Accept', 'application/json, text/event-stream')
    },
    agent: { disabled: true },
    telemetry: false,
    persistAuth: false,
    favicon: siteLogoPath
  },
  {
    headers: {
      Link: '<' + origin + '/api-reference>; rel="canonical", </openapi.json>; rel="service-desc"'
    }
  }
)

export async function GET() {
  const response = await reference()
  const { title, description } = apiCard
  const image = socialImages('/api-reference', title)[0]
  const url = origin + '/api-reference'
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    inLanguage: 'en',
    image: image.url,
    url,
    description
  }).replaceAll('<', '\\u003c')
  const intro = `<section id="api-intro"><h1>CSBuddy Public API Reference</h1>
    <p>Browse the resource catalog and RSS feeds. Try <a href="/api/v1/categories"><code>GET /api/v1/categories</code></a>
    or download the <a href="/openapi.json">OpenAPI specification</a>.</p></section><script>
    const intro = document.getElementById('api-intro')
    const ready = new MutationObserver(() => {
      if (!document.querySelector('h1:not(#api-intro *)')) return
      ready.disconnect()
      requestAnimationFrame(() => requestAnimationFrame(() => intro.remove()))
    })
    ready.observe(document.body, {childList:true,subtree:true})
    setTimeout(() => {
      ready.disconnect()
      if (document.querySelector('#app a, #app button')) intro.remove()
    }, 5000)
  </script>`
  const tags = {
    'og:type': 'website',
    'og:site_name': siteName,
    'og:url': url,
    'og:title': title,
    'og:description': description,
    'og:image': image.url,
    'og:image:alt': image.alt,
    'og:image:width': image.width,
    'og:image:height': image.height,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image.url,
    'twitter:image:alt': image.alt
  }
  const social = Object.entries(tags)
    .map(
      ([key, value]) =>
        `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${Bun.escapeHTML(String(value))}">`
    )
    .join('')
  const html = (await response.text())
    .replace('<html>', '<html lang="en">')
    .replace('</head>', social + '</head>')
    .replace(/<body[^>]*>/, '$&' + intro)
    .replace(
      '</head>',
      `<style>html{background:#101010;color:#eee;color-scheme:dark}body{margin:0}body:has(#api-intro)>:not(#api-intro){visibility:hidden}#api-intro{position:absolute;inset:0;box-sizing:border-box;padding:clamp(1rem,6vw,4rem);font:1rem/1.6 system-ui}#api-intro a{color:#84ebd4}</style><meta name="description" content="${description}"><link rel="canonical" href="${url}"><script type="application/ld+json">${schema}</script></head>`
    )
  return new Response(html, { headers: response.headers })
}
