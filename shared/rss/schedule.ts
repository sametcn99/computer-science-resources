export type Period = '24h' | '7d'
export const zone = 'Europe/Istanbul'
const local = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  hourCycle: 'h23'
})
// Allow recovery within the scheduled hour, never replay historical reports.
export function scheduled(now: number) {
  const { year, month, day, weekday, hour } = Object.fromEntries(
    local.formatToParts(now).map((p) => [p.type, p.value])
  )
  const period: Period | undefined =
    hour === '21' ? '24h' : weekday === 'Sun' && hour === '20' ? '7d' : undefined
  return period && { period, day: year + '-' + month + '-' + day }
}
