import { categories } from '../shared/editorial-catalog'

export function inventory() {
  const nodes: { id: string; name: string; parent: string }[] = []
  const publishers = new Map<string, [string, string, string]>()
  for (const c of categories) {
    nodes.push({ id: c.id, name: c.label, parent: '' })
    for (const t of c.topics) {
      const parent = c.id + '/' + t.id
      nodes.push({ id: parent, name: t.name, parent: c.id })
      for (const sub of t.subtopics ?? [])
        nodes.push({ id: parent + '/' + sub.id, name: sub.name, parent })
      for (const p of t.rows) publishers.set(p.url, [p.url, p.name, p.slug])
    }
  }
  return { nodes, publishers: [...publishers.values()] }
}
if (import.meta.main) await Bun.write('dist/discord-catalog.json', JSON.stringify(inventory()))
