export const siteName = 'CSBuddy'
export const siteLogoPath = '/logo.svg?v=2'
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
export const origin = site.origin
export const repo = 'https://github.com/sametcn99/computer-science-resources'
export const contactEmail = 'sametcn99@gmail.com'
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

export function referralUrl(href: string) {
  const url = new URL(href)
  const referral = new URLSearchParams()
  if (!url.searchParams.has('utm_source')) referral.set('utm_source', site.hostname)
  if (!url.searchParams.has('utm_medium')) referral.set('utm_medium', 'referral')
  // Append to the original query so existing parameter encoding stays intact.
  if (referral.size) url.search += (url.search ? '&' : '?') + referral.toString()
  return url.href
}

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
