export const pageSize = 24
export const prices = ['free', 'freemium', 'paid'] as const
export type Price = (typeof prices)[number]
export type AccessCheck = { status: 'unconfirmed' | 'reviewed'; date: string }
export type ResourceCredit = {
  addedBy: string
  addedByName?: string
  issueNumber?: number
}
export type ResourceMetadata = ResourceCredit & {
  productRelated?: boolean
  productRelatedFeed?: boolean
}
export type Entry = {
  labels?: string[]
  addedAt: string
  exercise?: string
  accessCheck?: AccessCheck
  name: string
  url: string
  slug: string
  canonicalSlug?: string
  description: string
  price: string
  category: string
  topic: string
  subtopic?: string
}
export type Section = { id: string; name: string; count: number }
export type TopicSection = Section & { subtopics?: Section[] }
export type NavigationSection = Section & { topics: TopicSection[] }

export function pagePath(base: string, page: number) {
  return page === 1 ? base : (base === '/' ? '/resources' : base) + '/page/' + page
}

export type Preview = { title: string; description?: string; site?: string } | null

export function resourceTimestamp({ url, addedAt }: { url: string; addedAt: string }) {
  const time = Date.parse(addedAt)
  if (
    !Number.isFinite(time) ||
    time > Date.now() ||
    new Date(time).toISOString().replace('.000Z', 'Z') !== addedAt ||
    addedAt.length !== 20
  )
    throw Error(
      `Invalid addedAt for ${url}. Expected a valid UTC timestamp no later than now, received ${addedAt}`
    )
  return time
}
