import { schemas, type Schema } from '../openapi.json/models'
import type { ToolName } from './schema'

// A Tool has no OpenAPI document to resolve component references against.
function standalone(model: keyof typeof schemas): Schema {
  return JSON.parse(
    JSON.stringify(schemas[model], (_, value) => {
      if (typeof value?.$ref !== 'string') return value
      return schemas[value.$ref.split('/').pop() as keyof typeof schemas]
    })
  )
}
function output(model: keyof typeof schemas) {
  return {
    type: 'object',
    anyOf: [
      standalone(model),
      {
        type: 'object',
        properties: { error: { type: 'string' }, status: { type: 'integer' } },
        required: ['error']
      }
    ]
  }
}
export const outputs = {
  list_resource_categories: output('Categories'),
  browse_collection: output('ResourcePage'),
  get_resource_details: output('ResourceDetail'),
  get_resource_details_batch: output('Batch'),
  find_related_resources: output('Related'),
  list_rss_sources: output('SourcePage'),
  get_rss_facets: output('Facets'),
  search_rss_posts: output('SearchPostPage')
} satisfies Record<ToolName, Schema>
