export type Visit = { start: number; last: number; previous?: number }
export const visitGap = 30 * 60 * 1000
export function validVisit(input: unknown): input is Visit {
  if (!input || typeof input !== 'object') return false
  const { start, last, previous } = input as Visit
  return (
    Number.isSafeInteger(start) &&
    start > 0 &&
    Number.isSafeInteger(last) &&
    last >= start &&
    last <= 8640000000000000 &&
    (previous === undefined || (Number.isSafeInteger(previous) && previous > 0 && previous < start))
  )
}
export function activity(previous: Visit | undefined, now: number): Visit {
  if (!previous || now < previous.last) return { start: now, last: now }
  if (now - previous.last >= visitGap) return { start: now, last: now, previous: previous.last }
  return { ...previous, last: now }
}
export function publishedSince(visit: Visit | undefined, stamp: number) {
  return visit?.previous !== undefined && stamp > visit.previous && stamp <= visit.start
}
