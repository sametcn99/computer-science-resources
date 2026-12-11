import { ApiReference } from '@scalar/nextjs-api-reference'
import { origin } from '../shared'

export const dynamic = 'force-static'
export const GET = ApiReference(
  {
    pageTitle: 'CSBuddy Public API Reference',
    url: '/openapi.json',
    cdn: '/api-reference/scalar.js',
    theme: 'purple',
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
    favicon: '/logo.svg'
  },
  {
    headers: {
      Link: '<' + origin + '/api-reference>; rel="canonical", </openapi.json>; rel="service-desc"'
    }
  }
)
