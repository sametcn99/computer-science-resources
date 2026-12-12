import type { NavigationSection } from './shared'

export function categoryRecord(section: NavigationSection) {
  const path = '/resources/' + section.id
  return {
    ...section,
    path,
    topics: section.topics.map(({ subtopics, ...topic }) => {
      const base = path + '/' + topic.id
      return {
        ...topic,
        path: base,
        ...(subtopics
          ? { subtopics: subtopics.map((t) => ({ ...t, path: base + '/' + t.id })) }
          : {})
      }
    })
  }
}
