import { redistribute, type Post } from '../../../shared/rss/posts'
import { normalize } from '../../../shared/search'

import { classify } from '../../../shared/resource-facets'
export { topics, labels } from '../../../shared/resource-facets'
const languages: Record<string, RegExp> = {
  Spanish: /\b(el|los|las|del|para|una|con|desde|cómo|que|por|más|en|de)\b/giu,
  French: /\b(les|des|du|une|avec|dans|pour|comment|sur|est)\b/giu,
  Portuguese: /\b(uma|com|como|dos|das|por|que|para|você|não|seu|em)\b/giu,
  Turkish: /(?:^|\s)(bir|ile|nasıl|için|ve|bu|olan|veya|neden)(?=\s|$)/giu,
  English: /\b(the|an|with|from|your|this|why|how|to|is|are|and|for|what|you|using|in|of)\b/gi
}
export function language(text: string) {
  const score = Object.entries(languages)
    .map(([name, re]) => ({ name, n: new Set(text.toLowerCase().match(re)).size }))
    .sort((a, b) => b.n - a.n)
  return score[0].n >= 2 && score[0].n > score[1].n ? score[0].name : 'Unknown'
}
export function classifyPost(p: Post) {
  const text = [p.title, p.tag, p.summary.slice(0, 350)].join(' ')
  const tags = classify([p.title, p.tag].join(' '))
  return {
    ...redistribute(p),
    tags: tags.length ? tags : classify(text),
    language: language(text),
    domain: new URL(p.source.url).hostname.replace(/^www\./, ''),
    key: normalize(p.title)
  }
}
export type Story = ReturnType<typeof classifyPost>
export function balance(rows: Story[]) {
  const authors = new Set<string>(),
    domains = new Map<string, number>(),
    chosen = new Set<Story>()
  // Fill one slot per domain before repeating a platform.
  for (const cap of [1, 2, 3])
    for (const row of rows) {
      if (chosen.size === 12) break
      const n = domains.get(row.domain) ?? 0
      if (n >= cap || authors.has(row.source.url)) continue
      domains.set(row.domain, n + 1)
      authors.add(row.source.url)
      chosen.add(row)
    }
  return [...chosen, ...rows.filter((r) => !chosen.has(r))]
}
export type Writer = {
  name: string
  url: string
  topic: string
  feed?: string
  latest?: string
  checked?: number
  success?: number
  failures?: number
  description?: string
}
export type Material = {
  name: string
  url: string
  slug: string
  price: string
  topic: string
  labels: string[]
}
export type Index = { stories: Story[]; writers: Writer[] }
