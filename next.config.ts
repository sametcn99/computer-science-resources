import type { NextConfig } from 'next'

const workerSetting = Bun.env.CSBUDDY_BUILD_WORKERS
const buildWorkers = workerSetting === undefined ? undefined : Number(workerSetting)
if (buildWorkers !== undefined && (!Number.isSafeInteger(buildWorkers) || buildWorkers < 1)) {
  throw new Error('CSBUDDY_BUILD_WORKERS must be a positive integer')
}

export default {
  output: Bun.env.CSBUDDY_STANDALONE === '1' ? 'standalone' : undefined,
  ...(buildWorkers === undefined
    ? {}
    : {
        experimental: {
          cpus: Math.min(buildWorkers, Math.max(1, navigator.hardwareConcurrency - 1)),
          staticGenerationMaxConcurrency: 4
        }
      }),
  outputFileTracingIncludes: {
    '/og/*': ['./node_modules/@fontsource/inter/files/inter-latin-{500,700}-normal.woff']
  },
  poweredByHeader: false,
  async headers() {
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
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
        ]
      },
      ...pages,
      {
        source: '/:asset([a-z0-9-]+\\.(?:png|svg|ico))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }]
      },
      {
        source: '/favicons/:id.webp',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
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
