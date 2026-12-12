import { categories, editorial } from '../shared/editorial-catalog'

// Ship only a small index and a change fingerprint to the publisher.
export const inventory = {
  resources: editorial.length,
  revision: Bun.SHA256.hash(
    JSON.stringify(categories.map((c) => [c.id, c.topics.map((t) => [t.id, t.rows])])),
    'hex'
  ),
  groups: categories.map((c) => ({ name: c.label, topics: c.topics.map((t) => t.name) }))
}
if (import.meta.main) await Bun.write('dist/directory.json', JSON.stringify(inventory))
