import type { View } from '../../../data/rss-schemas'
import viewData from '../../../data/rss/views.json'
import { limitQuery } from '../../../shared/search'

export const quickTopics = viewData.quickTopics
export const tabs = ['All', 'Unread', 'Saved', 'Most Read'] as const
export const dateRanges = [
  ['', 'Any time'],
  ['1', 'Last 24 hours'],
  ['7', 'Last 7 days'],
  ['30', 'Last 30 days']
] as const

export const maxSources = 12
export const maxTopics = 12
export const maxFilterLength = 5500

export type Filters = {
  tab: (typeof tabs)[number]
  query: string
  topics: string[]
  sources: string[]
  days: (typeof dateRanges)[number][0]
  window?: '24h' | '7d'
  oldest: boolean
}

export type FeedFilters = Pick<Filters, 'topics' | 'sources' | 'days'>
export type SavedView = { id: string; name: string; filters: Filters }

export const defaults: Filters = {
  tab: 'All',
  query: '',
  topics: [],
  sources: [],
  days: '',
  oldest: false
}

export function connectionSelection(f: Filters) {
  const mostRead: '' | '24h' | '7d' = f.tab === 'Most Read' ? (f.window ?? '24h') : ''
  return {
    sources: f.sources,
    topics: f.topics,
    query: f.query,
    hours: Number(f.days) * 24,
    mostRead
  }
}

export const presets: SavedView[] = (viewData.views as View[]).map((view) => ({
  ...view,
  filters: { ...defaults, ...view.filters }
}))

function selected(values: string[], size: number, limit: number) {
  return [...new Set(values.filter((value) => value && value.length <= size))].slice(0, limit)
}

export function readFilters(params: URLSearchParams): Filters {
  return {
    tab: tabs.find((tab) => tab.toLowerCase().replace(' ', '-') === params.get('view')) ?? 'All',
    window: params.get('window') === '7d' ? '7d' : '24h',
    query: limitQuery((params.get('q') ?? '').trim()),
    topics: selected(params.getAll('topic'), 256, maxTopics),
    sources: selected(params.getAll('source'), 2048, maxSources),
    days: dateRanges.find(([value]) => value === params.get('days'))?.[0] ?? '',
    oldest: params.get('sort') === 'old'
  }
}

export function filterParams(filters: Filters, since?: string) {
  const params = new URLSearchParams()
  if (filters.query.trim()) params.set('q', filters.query.trim())
  for (const topic of [...filters.topics].sort()) params.append('topic', topic)
  for (const source of [...filters.sources].sort()) params.append('source', source)
  if (filters.tab === 'Most Read') params.set('window', filters.window ?? '24h')
  else if (filters.oldest) params.set('sort', 'old')
  if (since !== undefined) {
    if (since) params.set('since', since)
  } else {
    if (filters.days) params.set('days', filters.days)
    if (filters.tab !== 'All') params.set('view', filters.tab.toLowerCase().replace(' ', '-'))
  }
  return params
}

export function dateLabel(days: Filters['days']) {
  return dateRanges.find(([value]) => value === days)![1]
}

// A parent already includes all its children. Selecting a child narrows that group.
export function toggleTopic(selected: string[], value: string) {
  const parent = value.split(' / ')[0]
  const remaining = selected.filter((t) =>
    value === parent ? !t.startsWith(parent + ' / ') : t !== parent
  )
  return toggle(remaining, value)
}

export function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}
