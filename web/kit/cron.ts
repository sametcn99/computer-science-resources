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
export function preview(text: string, utc: boolean, now = Date.now(), zone?: string) {
  requireInput(Number.isFinite(now) && Math.abs(now) < 8.63e15, 'Choose a valid starting instant.')
  const formatter = zone
    ? new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
    : undefined
  const offset = (ms: number) => {
    const name = formatter!.formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value
    if (name === 'GMT' || name === 'UTC') return 0
    const match = name?.match(/^GMT([+-])(\d\d):(\d\d)$/)
    requireInput(match, 'Time zone unavailable in this browser.')
    return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
  }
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
  if (zone) {
    // Test each real clock hour in chronological order. Detect offset
    // transitions before skipping any local minutes, including half-hour shifts.
    let ms = Math.floor(now / 60000) * 60000 + 60000
    let shift = offset(ms)
    while (ms < limit && list.length < 5) {
      const wall = new Date(ms + shift * 60000)
      const dayMatches = days.has(wall.getUTCDate()),
        weekMatches = weeks.has(wall.getUTCDay())
      const ok =
        months.has(1 + wall.getUTCMonth()) &&
        (both ? dayMatches || weekMatches : dayMatches && weekMatches) &&
        hours.has(wall.getUTCHours())
      const through = ms + 60000 * (60 - wall.getUTCMinutes())
      const later = offset(through)
      if (ok || shift !== later) {
        for (; ms < Math.min(limit, through) && list.length < 5; ms += 60000) {
          const delta = later === shift ? shift : offset(ms)
          const t = new Date(ms + delta * 60000)
          const day = days.has(t.getUTCDate()),
            week = weeks.has(t.getUTCDay())
          if (
            months.has(t.getUTCMonth() + 1) &&
            (both ? day || week : day && week) &&
            hours.has(t.getUTCHours()) &&
            minutes.has(t.getUTCMinutes())
          )
            list.push(
              t.toISOString().slice(0, 16).replace('T', ' ') +
                ' ' +
                zone +
                ' · ' +
                new Date(ms).toISOString()
            )
        }
      } else ms = through
      shift = later
    }
    return list.length ? list.join('\n') : 'No occurrences in the next eight years.'
  }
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
export const run: Operation = ({ text, mode, options }) =>
  preview(
    text,
    mode === 'UTC',
    options?.after ? Date.parse(options.after + 'Z') : Date.now(),
    mode && !['UTC', 'Local'].includes(mode) ? mode : undefined
  )
