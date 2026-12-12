import { maxQuery } from '../../../shared/search'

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

export const presets: SavedView[] = [
  {
    id: 'most-read-day',
    name: 'Most Read · Last 24 hours',
    filters: { ...defaults, tab: 'Most Read', window: '24h' }
  },
  {
    id: 'most-read-week',
    name: 'Most Read · Last 7 days',
    filters: { ...defaults, tab: 'Most Read', window: '7d' }
  },
  { id: 'morning', name: 'Morning briefing', filters: { ...defaults, tab: 'Unread', days: '1' } },
  {
    id: 'engineering',
    name: 'Engineering weekly',
    filters: { ...defaults, topics: ['Engineering Publications'], days: '7' }
  },
  {
    id: 'research',
    name: 'Research roundup',
    filters: { ...defaults, topics: ['Academic Journals', 'Research Archives'], days: '30' }
  },
  {
    id: 'hacker-news-today',
    name: 'Hacker News today',
    filters: { ...defaults, topics: ['Hacker News'], days: '1' }
  },
  {
    id: 'show-hn',
    name: 'Show HN projects',
    filters: { ...defaults, sources: ['https://news.ycombinator.com/show'], days: '7' }
  },
  {
    id: 'ask-hn',
    name: 'Ask HN discussions',
    filters: { ...defaults, sources: ['https://news.ycombinator.com/ask'], days: '7' }
  },
  {
    id: 'technical-articles',
    name: 'Technical deep dives',
    filters: { ...defaults, topics: ['Technical Articles'], days: '7' }
  },
  {
    id: 'security',
    name: 'Security this week',
    filters: { ...defaults, query: 'security', days: '7' }
  },
  {
    id: 'machine-learning',
    name: 'Machine learning weekly',
    filters: { ...defaults, query: 'machine learning', days: '7' }
  }
]

function selected(values: string[], size: number, limit: number) {
  return [...new Set(values.filter((value) => value && value.length <= size))].slice(0, limit)
}

export function readFilters(params: URLSearchParams): Filters {
  return {
    tab: tabs.find((tab) => tab.toLowerCase().replace(' ', '-') === params.get('view')) ?? 'All',
    window: params.get('window') === '7d' ? '7d' : '24h',
    query: (params.get('q') ?? '').slice(0, maxQuery),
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

export function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}
