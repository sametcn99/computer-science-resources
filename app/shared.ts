export const origin = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://computer-science-resources.vercel.app'
).origin
export const repo = 'https://github.com/sametcn99/computer-science-resources'
export const pageSize = 24
export const prices = ['free', 'freemium', 'paid'] as const
export type Price = (typeof prices)[number]
export type Entry = {
  name: string
  url: string
  slug: string
  canonicalSlug?: string
  icon?: string
  description: string
  price: string
  category: string
  topic: string
}
export type Section = { id: string; name: string; count: number }
export type NavigationSection = Section & { topics: Section[] }
export function pagePath(base: string, page: number) {
  return page === 1 ? base : (base === '/' ? '/resources' : base) + '/page/' + page
}

export const agentSearch = {
  instructions: 'Search the computer science archive by keyword. Results are returned as Markdown.',
  endpoint: origin + '/.well-known/search?q={query}',
  method: 'GET',
  documentation: origin + '/llms.txt'
}

export function resourcePath(entry: Entry) {
  return '/resource/' + entry.slug
}

export function canonicalResourcePath(entry: Entry) {
  return '/resource/' + (entry.canonicalSlug ?? entry.slug)
}
