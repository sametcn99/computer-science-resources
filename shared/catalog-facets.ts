import facts from '../data/catalog-settings/resource-facts.json'
import formats from '../data/catalog-settings/learning-formats.json'
import type { Entry } from './resources'
import { deriveFacets } from './resource-facets'

// Only catalog builders and server routes need all editorial annotations.
// Cards and saved snapshots carry the labels for their own resource.
const metadata = new Map<string, Record<string, string | string[]>>(Object.entries(facts))
const descriptions = new Map(Object.entries(formats))

export function facets(row: Entry, summary = '', now = Date.now()) {
  return deriveFacets(row, summary, now, metadata.get(row.url), descriptions.get(row.slug))
}
