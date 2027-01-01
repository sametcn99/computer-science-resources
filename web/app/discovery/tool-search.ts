import { type DiscoveryQuery, parseQuery } from '../../../shared/discovery'
import { normalize } from '../../../shared/search'
import { tools } from '../tools/registry'

// Build the local index once when the palette loads. Keep registry order for equal scores.
const index = tools.map((tool) => {
  const [id, name, detail, category, , keywords] = tool
  return {
    tool,
    key: normalize(id),
    title: normalize(name),
    keywords: normalize(keywords ?? '').split(' '),
    text: normalize([id, name, category, detail, keywords].join(' '))
  }
})

export function matchingTools(draft: string) {
  if (!draft.trim()) return tools
  let plan: DiscoveryQuery
  try {
    // The directory uses a standalone arrow in names such as “CSV ↔ JSON”.
    plan = parseQuery(draft.replaceAll('↔', ' '))
  } catch {
    // All still validates incomplete filters and quotes when the reader submits.
    return []
  }
  if (
    plan.saved ||
    plan.following ||
    plan.unread ||
    plan.publishedFrom !== undefined ||
    plan.publishedUntil !== undefined ||
    Object.keys(plan.facets).length
  )
    return []

  const query = normalize(plan.text)
  const words = query ? query.split(' ') : []
  if (!words.length && !plan.phrases.length) return []
  const matches = index.filter(
    ({ text }) =>
      words.every((word) => text.includes(word)) &&
      plan.phrases.every((phrase) => (' ' + text + ' ').includes(' ' + phrase + ' '))
  )
  function score(row: (typeof index)[number]) {
    if (row.key === query || row.title === query) return 0
    if (row.keywords.includes(query)) return 1
    if (row.key.startsWith(query) || row.title.startsWith(query)) return 2
    if (row.key.includes(query) || row.title.includes(query)) return 3
    return 4
  }
  return matches.sort((a, b) => score(a) - score(b)).map((row) => row.tool)
}
