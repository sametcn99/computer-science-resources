/** @type {import('next').NextConfig} */
export default {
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
      ...pages,
      {
        source: '/favicons/:id.webp',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
      }
    ]
  },
  async redirects() {
    return [
      { source: '/resources', destination: '/', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/resources/:path*/index.html', destination: '/resources/:path*', permanent: true }
    ]
  }
}
