import topics from '../../../../data/start/topics.json'
export { topics }
export type Topic = (typeof topics)[number]
export const topicById = new Map(topics.map((t) => [t.id, t]))
export function cycle<T>(rows: T[], day: number, match: (item: T) => boolean) {
  // Sort by stable ID, then interleave preferred subjects. Every entry gets one
  // turn before the sequence repeats, even with a single selected interest.
  const first = rows.filter(match),
    other = rows.filter((x) => !match(x))
  const n = first.length
  const sorted = [] as T[]
  for (let i = 0; i < rows.length; i++) {
    const preferred = Math.ceil(((i + 1) * n) / rows.length) > Math.ceil((i * n) / rows.length)
    const item = preferred ? first.shift() : other.shift()
    if (item) sorted.push(item)
  }
  return sorted[((day % rows.length) + rows.length) % rows.length]
}
export const stable = <T extends { id: string }>(a: T, b: T) =>
  a.id < b.id ? -1 : a.id === b.id ? 0 : 1

export function dailyTopic(day: number, interests: string[], chosen = '') {
  return (
    topicById.get(chosen) ??
    cycle([...topics].sort(stable), day, (r) => interests.includes(r.subject))
  )
}
