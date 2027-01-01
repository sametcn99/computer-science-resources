import { type Operation, requireInput } from './operation'
function range(field: string, lo: number, hi: number, names = '') {
  const included = new Set<number>()
  const list = names ? names.split(' ') : []
  function parse(s: string) {
    const value = list.includes(s) ? lo + list.indexOf(s) : /^\d+$/.test(s) ? Number(s) : NaN
    requireInput(
      value >= lo && value <= hi,
      'Value outside ' + lo + '–' + hi + ' in cron expression.'
    )
    return value
  }
  for (const term of field.toLowerCase().split(',')) {
    const [part, step = '1', extra] = term.split('/')
    requireInput(
      extra === undefined && /^\d+$/.test(step) && +step >= 1 && +step <= hi - lo + 1,
      'Invalid step size.'
    )
    const [a, b, more] = part.split('-')
    const start = a === '*' ? lo : parse(a)
    const end = b !== undefined ? parse(b) : a === '*' || term.includes('/') ? hi : start
    requireInput(
      more === undefined && start <= end && !(a === '*' && b !== undefined),
      'Invalid cron range.'
    )
    for (let i = start; i <= end; i += +step) included.add(i)
  }
  return included
}
export function preview(text: string, utc: boolean, now = Date.now()) {
  const parts = text.trim().split(/\s+/)
  requireInput(
    parts.length === 5 && text.length <= 240,
    'Use five fields for minute, hour, day, month and weekday.'
  )
  const [minute, hour, day, month, weekday] = parts
  const minutes = range(minute, 0, 59),
    hours = range(hour, 0, 23),
    days = range(day, 1, 31)
  const months = range(month, 1, 12, 'jan feb mar apr may jun jul aug sep oct nov dec')
  const weeks = range(weekday, 0, 7, 'sun mon tue wed thu fri sat')
  if (weeks.has(7)) weeks.add(0)
  const both = !day.startsWith('*') && !weekday.startsWith('*')
  const list = []
  const limit = now + 8 * 366 * 86400000
  const time = new Date(Math.floor(now / 60000) * 60000 + 60000)
  while (+time < limit && list.length < 5) {
    const dayMatches = days.has(utc ? time.getUTCDate() : time.getDate())
    const weekMatches = weeks.has(utc ? time.getUTCDay() : time.getDay())
    const today =
      months.has(1 + (utc ? time.getUTCMonth() : time.getMonth())) &&
      (both ? dayMatches || weekMatches : dayMatches && weekMatches)
    const minuteOfHour = utc ? time.getUTCMinutes() : time.getMinutes()
    if (today && hours.has(utc ? time.getUTCHours() : time.getHours())) {
      if (minutes.has(minuteOfHour)) list.push(utc ? time.toISOString() : time.toString())
      time.setTime(+time + 60000)
    } else {
      // Advance in real minutes, including repeated local hours at a DST boundary.
      const delta = 60 - minuteOfHour
      const target = +time + delta * 60000
      const shifts = !utc && new Date(target).getTimezoneOffset() !== time.getTimezoneOffset()
      time.setTime(shifts ? +time + 60000 : target)
    }
  }
  return list.length ? list.join('\n') : 'No occurrences in the next eight years.'
}
export const run: Operation = ({ text, mode }) => preview(text, mode === 'UTC')
