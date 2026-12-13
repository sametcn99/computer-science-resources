import articles from '../data/catalog-settings/reading.json'

const reading: Record<string, { title: string; url: string }[]> = articles
export function startingArticles(url: string) {
  return reading[url] ?? []
}
