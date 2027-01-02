export const day = 86400000
export const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const date = (s: string) =>
  new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const fmt = (n: number) => n.toLocaleString('en-US')
export const card = 'min-w-0 border border-solid border-(--line) rounded-2xl bg-(--slate-2)'
export const select =
  'min-h-[44px] min-w-0 max-w-[62%] cursor-pointer rounded-lg border border-solid border-(--slate-6) px-2 md:px-3 bg-(--slate-3) text-[13px] text-(--slate-12) [font-family:inherit] hover:border-(--slate-8)'
export const toggle =
  'min-h-[44px] px-2 md:px-3 text-[13px] rounded-lg font-medium text-(--soft) hover:text-(--slate-12) aria-pressed:bg-(--mint-4)! aria-pressed:text-(--accent)!'
export const metrics = {
  views: 'Page views',
  clicks: 'Publisher clicks',
  redirects: 'Publisher redirects'
}
export type Metric = keyof typeof metrics
export const rankings = {
  views: 'Pages',
  resources: 'Resources',
  categories: 'Categories',
  posts: 'RSS articles'
}
export type Ranking = keyof typeof rankings
export const tabs = [
  'Content',
  'Traffic',
  'Devices',
  'Engagement',
  'Publishers',
  'Coverage'
] as const
export type Tab = (typeof tabs)[number]
export const ranges = [1, 7, 30, 90] as const
export type Range = { days: (typeof ranges)[number] } | { from: string; to: string }
export type Filters = { range: Range; metric: Metric; tab: Tab; rank: Ranking }
export function dateIssue(from: string, to: string, today: string) {
  if (
    ![from, to].every(
      (s) =>
        /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)) === s
    )
  )
    return 'Enter both dates in full.'
  if (from > to) return 'The end date must be on or after the start date.'
  if (from < iso(Date.parse(today) - 89 * day) || to > today)
    return 'Choose dates within the last 90 UTC days, including today.'
  return ''
}
export function readFilters(q: URLSearchParams, today: string): Filters {
  const from = q.get('from') ?? '',
    to = q.get('to') ?? ''
  const metric = q.get('metric'),
    rank = q.get('rank')
  return {
    range: !dateIssue(from, to, today)
      ? { from, to }
      : { days: ranges.find((n) => String(n) === q.get('days')) ?? 7 },
    metric: metric && Object.hasOwn(metrics, metric) ? (metric as Metric) : 'views',
    rank: rank && Object.hasOwn(rankings, rank) ? (rank as Ranking) : 'views',
    tab: tabs.find((t) => t.toLowerCase() === q.get('tab')) ?? 'Content'
  }
}
export function query({ range, metric, rank, tab }: Filters) {
  const params = new URLSearchParams()
  if ('days' in range) {
    if (range.days !== 7) params.set('days', String(range.days))
  } else {
    params.set('from', range.from)
    params.set('to', range.to)
  }
  if (metric !== 'views') params.set('metric', metric)
  if (rank !== 'views') params.set('rank', rank)
  if (tab !== 'Content') params.set('tab', tab.toLowerCase())
  return params.size ? '?' + params.toString() : ''
}
export function lastWeek(today: string) {
  const time = Date.parse(today)
  const monday = time - ((new Date(time).getUTCDay() + 6) % 7) * day
  return { from: iso(monday - 7 * day), to: iso(monday - day) }
}
