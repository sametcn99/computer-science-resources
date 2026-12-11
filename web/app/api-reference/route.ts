import { ApiReference } from '@scalar/nextjs-api-reference'
import { origin, siteLogoPath } from '../shared'

export const dynamic = 'force-static'
export const GET = ApiReference(
  {
    pageTitle: 'CSBuddy Public API Reference',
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
    favicon: siteLogoPath
  },
  {
    headers: {
      Link: '<' + origin + '/api-reference>; rel="canonical", </openapi.json>; rel="service-desc"'
    }
  }
)
