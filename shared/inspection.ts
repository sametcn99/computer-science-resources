import { domain } from './public-destination'
import { signed } from './rss/links'

export function inspectionUrl(input: unknown) {
  if (
    typeof input !== 'string' ||
    input.length > 2048 ||
    !input.trim() ||
    /[\\\p{Cc}]/u.test(input)
  )
    return
  const value = input.trim()
  if (value.includes('://') && !value.toLowerCase().startsWith('https://')) return
  const url = URL.parse(/^https?:\/\//i.test(value) ? value : 'https://' + value)
  if (
    url?.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !domain(url) ||
    url.hostname.endsWith('.') ||
    signed(url) ||
    [...url.searchParams.keys()].some((k) =>
      /key|secret|password|session|credential|code$/i.test(k)
    )
  )
    return
  url.hash = ''
  for (const k of [...url.searchParams.keys()])
    if (/^(utm_|gclid$|fbclid$)/i.test(k)) url.searchParams.delete(k)
  if (url.href.length <= 2048) return url
}
export type FeedFormat = 'RSS' | 'Atom' | 'JSON Feed'
export type FeedCandidate = {
  url: string
  format?: FeedFormat
  access: 'allowed' | 'blocked' | 'unknown'
  status: 'verified' | 'linked' | 'invalid' | 'unavailable'
  reason?: string
}
export type Discovery = {
  pages?: string[]
  feeds: FeedCandidate[]
  state: 'complete' | 'partial' | 'unavailable' | 'blocked' | 'busy'
}
export type Inspection = {
  discovery?: Discovery
  synced: boolean
  checked: number
  rss: boolean
  excluded: boolean
  rssOptOut: boolean
  previewOptOut: boolean
  previews: boolean
  links: boolean
  delay: number
  match: string | null
  paths: string[]
  total: number
  expires: number
}
