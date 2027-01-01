import { enabled } from '../discovery/features'

export const widgets = {
  links: ['Quick links', 'wide', 'public'],
  activity: ['Reading activity', 'wide', 'personal'],
  reading: ['Reading today', 'half', 'public'],
  discovery: ['Worth discovering', 'half', 'public'],
  topic: ['Topic of the day', 'wide', 'public'],
  trends: ['Trending in tech', 'half', 'public'],
  publishers: ['Publishers', 'half', 'personal'],
  recent: ['Recently added', 'wide', 'public'],
  challenge: ['Daily challenge', 'half', 'public'],
  quiz: ['Quick quiz', 'half', 'public'],
  research: ['Research spotlight', 'wide', 'public'],
  tools: ['Developer toolbox', 'half', 'public'],
  insights: ['Your week', 'half', 'personal']
} as const
export type Widget = keyof typeof widgets
export const widgetIds = Object.keys(widgets) as Widget[]
export function available(id: Widget, personal: boolean) {
  if (widgets[id][2] === 'personal' && !personal) return false
  if (['topic', 'challenge', 'quiz', 'research'].includes(id)) return enabled('learning')
  if (id === 'trends' || id === 'tools') return enabled(id)
  return true
}
export const presets: Record<string, Widget[]> = {
  Balanced: widgetIds.slice(0, 8),
  Minimal: ['links'],
  Developer: ['links', 'activity', 'reading', 'discovery', 'trends', 'tools', 'recent'],
  Student: ['links', 'reading', 'discovery', 'topic', 'challenge', 'quiz', 'insights'],
  Researcher: ['links', 'reading', 'discovery', 'topic', 'trends', 'publishers', 'research'],
  Reader: ['links', 'activity', 'reading', 'discovery', 'trends', 'publishers', 'insights']
}
export function move<T>(items: T[], from: number, to: number) {
  const next = items.slice()
  if (from >= 0 && from < items.length && to >= 0 && to < items.length)
    next.splice(to, 0, ...next.splice(from, 1))
  return next
}
export function layout(name = 'Balanced') {
  const visible = presets[name] ?? presets.Balanced
  return {
    order: [...new Set([...visible, ...widgetIds])],
    visible,
    clock: true,
    date: true,
    greeting: false,
    compact: false,
    background: 'Glow' as 'Glow' | 'Plain' | 'Dusk'
  }
}
