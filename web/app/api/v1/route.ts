import { origin, repo, siteName, submissionGuide, submissionPolicy } from '../../shared'
export const dynamic = 'force-static'
export function GET() {
  return Response.json({
    name: siteName,
    version: '1',
    repository: repo,
    license: 'AGPL-3.0-only',
    submissionPolicy,
    links: {
      reference: origin + '/api-reference',
      specification: origin + '/openapi.json',
      categories: origin + '/api/v1/categories',
      resources: origin + '/api/v1/resources',
      facets: origin + '/api/v1/rss/facets',
      batch: origin + '/api/v1/resources/batch',
      connections: origin + '/api/v1/rss/connections',
      connectionsGuide: origin + '/docs/rss-connections',
      rss: origin + '/api/v1/rss/posts',
      stats: origin + '/api/v1/stats',
      sponsors: origin + '/api/v1/sponsors',
      submissionGuide,
      submitResource: repo + '/issues/new?template=resource.yml',
      correctResource: repo + '/issues/new?template=correction.yml'
    }
  })
}
