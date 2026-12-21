export const actions = [
  'resource_open',
  'source_visit',
  'resource_save',
  'search',
  'search_empty',
  'filter_apply',
  'collection_created',
  'profile_import',
  'profile_export',
  'opml_export',
  'follow',
  'compare'
] as const
export type Action = (typeof actions)[number]
export const sources = [
  'Direct / unknown',
  'Internal',
  'Google',
  'Bing',
  'DuckDuckGo',
  'GitHub',
  'Reddit',
  'LinkedIn',
  'Hacker News',
  'X',
  'AI assistants',
  'Telegram',
  'Discord',
  'Other'
]
export const campaigns = ['telegram', 'discord', 'newsletter', 'social', 'github']
export const times = ['Under 10s', '10–29s', '30–59s', '1–3 min', '3 min +']
export const depths = ['Under 25%', '25–49%', '50–74%', '75–99%', '100%']
export const placements = ['card', 'guide', 'detail', 'reading']
export const validId = (id: string) =>
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(id)
export type Rank = { label: string; n: number; href?: string }
export const minimumSample = 20
export const deliveryStates = [
  'accepted',
  'duplicate',
  'filtered',
  'rejected',
  'limited',
  'failed'
] as const
export const redirectStates = ['counted', 'automatic', 'unverified', 'error'] as const
export type Delivery = (typeof deliveryStates)[number]
export type Redirect = (typeof redirectStates)[number]
export type SeriesRow = {
  day: string
  views: number
  clicks: number
  html: number
  documents: number
}
export type Summary = {
  qualitySince: number
  delivery: Record<Delivery, number>
  redirects: Record<Redirect, number>
  html: number
  documents: number
  measuredRssViews: number
  measuredRssClicks: number
  from: string
  to: string
  asOf: number
  since: number | null
  live: number
  views: number
  rssViews: number
  rssClicks: number
  previous: { views: number; clicks: number; searches: number; empty: number; top?: Rank } | null
  clicks: number
  searches: number
  empty: number
  hourly: SeriesRow[]
  daily: SeriesRow[]
  lists: Record<string, Rank[]>
}
