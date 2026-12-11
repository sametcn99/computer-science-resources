import type { NavigationSection } from './shared'

export function categoryRecord(section: NavigationSection) {
  const path = '/resources/' + section.id
  return {
    ...section,
    path,
    topics: section.topics.map((topic) => ({ ...topic, path: path + '/' + topic.id }))
  }
}
