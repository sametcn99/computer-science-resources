import { categories } from '../catalog'
import type { Entry } from '../../../shared/resources'

function coverage(name: string, path: string, rows: Entry[]) {
  const count = (price: string) => rows.filter((r) => r.price === price).length
  return { name, path, free: count('free'), freemium: count('freemium'), paid: count('paid') }
}

export const groups = categories.map((category) => {
  const base = '/resources/' + category.id
  const rows = category.topics.flatMap((topic) => {
    const path = base + '/' + topic.id
    return [
      coverage(topic.name, category.topics.length === 1 ? base : path, topic.rows),
      ...(topic.subtopics ?? []).map((child) =>
        coverage(topic.name + ' / ' + child.name, path + '/' + child.id, child.rows)
      )
    ]
  })
  return { name: category.name, path: base, count: category.rows.length, rows }
})

export const counts = groups.flatMap((group) => group.rows)
