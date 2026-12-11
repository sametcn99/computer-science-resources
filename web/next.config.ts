import { resolve } from 'node:path'
import type { NextConfig } from 'next'

const workerSetting = Bun.env.CSBUDDY_BUILD_WORKERS
const buildWorkers = workerSetting === undefined ? undefined : Number(workerSetting)
if (buildWorkers !== undefined && (!Number.isSafeInteger(buildWorkers) || buildWorkers < 1)) {
  throw new Error('CSBUDDY_BUILD_WORKERS must be a positive integer')
}

export default {
  output: Bun.env.CSBUDDY_STANDALONE === '1' ? 'standalone' : undefined,
  turbopack: { root: resolve(__dirname, '..') },
  outputFileTracingRoot: resolve(__dirname, '..'),
  images: { unoptimized: true },
  experimental: {
    isrFlushToDisk: false,
    ...(buildWorkers === undefined
      ? {}
      : {
          cpus: Math.min(buildWorkers, Math.max(1, navigator.hardwareConcurrency - 1)),
          staticGenerationMaxConcurrency: 4
        })
  },
  outputFileTracingIncludes: {
    '/og/*': ['../node_modules/@fontsource/inter/files/inter-latin-{500,700}-normal.woff']
  },
  poweredByHeader: false,
  async headers() {
    const analytics = Bun.env.UMAMI_SCRIPT_URL ?? 'https://umami.sametcc.me/script.js'
    const tracker = analytics && URL.canParse(analytics) ? new URL(analytics).origin : ''
    const dev = process.env.NODE_ENV === 'development'
    const publicOrigin = new URL(Bun.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev').origin
    const cloudflareBeacon = 'https://static.cloudflareinsights.com/beacon.min.js'
    const scriptSources = ["'self'", "'unsafe-inline'"]
    if (dev) scriptSources.push("'unsafe-eval'")
    if (tracker) scriptSources.push(tracker)
    if (!dev && publicOrigin === 'https://csbuddy.dev')
      scriptSources.push(cloudflareBeacon, cloudflareBeacon + '/')
    const csp = [
      "default-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "frame-src 'none'",
      "form-action 'self'",
      "img-src 'self' data: blob: https://avatars.githubusercontent.com",
      "style-src 'self' 'unsafe-inline'",
      "script-src-attr 'none'",
      'script-src ' + scriptSources.join(' '),
      `connect-src 'self' ${dev ? 'ws: wss:' : ''} ${tracker}`
    ].join('; ')
    const pages = ['/', '/resources/:path*', '/resource/:slug'].map((source) => ({
      source,
      headers: [
        { key: 'Vary', value: 'Accept' },
        {
          key: 'Link',
          value:
            '</.well-known/api-catalog>; rel="api-catalog", </openapi.json>; rel="service-desc", </llms.txt>; rel="service-doc", </.well-known/ard.json>; rel="ard", </.well-known/ai-catalog.json>; rel="ai-catalog"'
        }
      ]
    }))
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
          },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
        ]
      },
      ...pages,
      {
        source: '/api/webmcp',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Accept' }
        ]
      },
      ...[
        '/api/v1/:path*',
        '/collection-search.json',
        '/suggestions.json',
        '/related.json',
        '/preview.json',
        '/rss/posts.json',
        '/rss/meta.json',
        '/rss/search.json',
        '/worker.json',
        '/site-icon/:host',
        '/.well-known/:path*',
        '/og/:id',
        '/sitemap.xml',
        '/robots.txt',
        '/llms.txt',
        '/llms-full.txt',
        '/markdown/:path*'
      ].map((source) => ({
        source,
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, HEAD, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'If-None-Match, Accept' },
          { key: 'Access-Control-Expose-Headers', value: 'ETag, X-RSS-Updated' }
        ]
      })),
      {
        source: '/:asset([a-z0-9-]+\\.(?:png|svg|ico))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }]
      }
    ]
  },
  async rewrites() {
    return [{ source: '/rss/posts.json', destination: '/api/rss/posts' }]
  },
  async redirects() {
    return [
      { source: '/resources', destination: '/', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
      {
        source: '/.well-known/agent-skills/search-cs-resources/SKILL.md',
        destination: '/.well-known/agent-skills/search-csbuddy/SKILL.md',
        permanent: true
      },
      { source: '/resources/:path*/index.html', destination: '/resources/:path*', permanent: true }
    ]
  }
} satisfies NextConfig
