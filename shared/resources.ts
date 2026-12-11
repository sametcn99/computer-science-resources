export const pageSize = 24
export const prices = ['free', 'freemium', 'paid'] as const
export type Price = (typeof prices)[number]
export type AccessCheck = { status: 'unconfirmed' | 'reviewed'; date: string }
export type Entry = {
  accessCheck?: AccessCheck
  name: string
  url: string
  slug: string
  canonicalSlug?: string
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

export type Preview = { title: string; description?: string; site?: string } | null
