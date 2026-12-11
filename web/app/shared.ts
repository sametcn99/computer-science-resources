import type { Entry } from '../../shared/resources'
export * from '../../shared/resources'

export const siteName = 'CSBuddy'
export const siteLogoPath = process.env.CSBUDDY_LOGO_PATH ?? '/logo.svg'
export const brandSpritePath = process.env.CSBUDDY_BRANDS_PATH ?? '/brands.svg'
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev')
export const origin = site.origin
export const repo = 'https://github.com/sametcn99/computer-science-resources'
export const contactEmail = 'sametcn99@gmail.com'
export const githubSponsorsUrl = 'https://github.com/sponsors/sametcn99'
export const sponsorPath = '/sponsor'
export const resourcesSponsorPath = sponsorPath + '#resources-spot'
export const rssSponsorPath = sponsorPath + '#rss-spot'
export const sponsorshipUrl = `mailto:${contactEmail}?subject=${encodeURIComponent(siteName + ' sponsorship')}`
export function referralUrl(href: string) {
  const url = new URL(href)
  const referral = new URLSearchParams()
  if (!url.searchParams.has('utm_source')) referral.set('utm_source', site.hostname)
  if (!url.searchParams.has('utm_medium')) referral.set('utm_medium', 'referral')
  // Append to the original query so existing parameter encoding stays intact.
  if (referral.size) url.search += (url.search ? '&' : '?') + referral.toString()
  return url.href
}

export const agentSearch = {
  instructions: 'Search the computer science archive by keyword. Results are returned as Markdown.',
  endpoint: origin + '/.well-known/search?q={query}',
  method: 'GET',
  documentation: origin + '/llms.txt'
}

export function resourcePath(entry: Entry) {
  return canonicalResourcePath(entry)
}

export function canonicalResourcePath(entry: Entry) {
  return '/resource/' + (entry.canonicalSlug ?? entry.slug)
}
