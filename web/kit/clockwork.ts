import { requireInput as check, type Operation } from './operation'
const day = 86400000
const iso = (ms: number) => new Date(ms).toISOString().split('T')[0]
const weekday = (ms: number) => (new Date(ms).getUTCDay() + 6) % 7
export function date(s: string) {
  const ms = Date.parse(s)
  check(
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && Number.isFinite(ms) && iso(ms) === s,
    'Enter a valid date as YYYY-MM-DD (years 1000–9999).'
  )
  return ms
}
export function instant(s: string) {
  date(s.slice(0, 10))
  const t = Date.parse(s)
  check(
    /T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?Z$/.test(s) && Number.isFinite(t),
    'Use a UTC time such as 2027-01-01T12:00:00Z.'
  )
  return t
}
function seconds(s: string) {
  check(/^\d{1,8}:[0-5]\d(:[0-5]\d)?$/.test(s), 'Use HH:MM or HH:MM:SS.')
  const [h, m, n = 0] = s.split(':').map(Number)
  return h * 3600 + m * 60 + n
}
function clock(n: number) {
  check(Number.isSafeInteger(n) && n >= 0, 'Enter a positive duration.')
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}
const leap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
export const run: Operation = ({ id, text, other, mode }) => {
  const s = text.trim(),
    lines = s.split(/\r?\n/).map((x) => x.trim()),
    n = Number(s)
  check(s, 'Enter a value.')
  switch (id) {
    case 'epoch-list':
      return lines
        .map((x) => {
          check(/^-?\d+$/.test(x), 'Use one integer per line.')
          return new Date(+x * (mode === 'Seconds' ? 1000 : 1)).toISOString()
        })
        .join('\n')
    case 'sum-time':
      return clock(lines.reduce((a, b) => a + seconds(b), 0))
    case 'decimal-hours':
      return mode === 'To decimal' ? String(seconds(s) / 3600) : clock(Math.round(n * 3600))
    case 'leap-year':
      check(/^[1-9]\d{3}$/.test(s), 'Enter a four-digit year.')
      return leap(n) ? 'Leap year · 366 days · February 29' : 'Common year · 365 days · February 28'
    case 'ordinal-date': {
      const y = +s.slice(0, 4),
        d = +s.slice(5)
      check(
        /^[1-9]\d{3}-\d{3}$/.test(s) && d >= 1 && d <= (leap(y) ? 366 : 365),
        'Enter a valid year and day such as 2028-060.'
      )
      return iso(Date.UTC(y, 0, d))
    }
    case 'excel-date': {
      const epoch = Date.UTC(1899, 11, 31)
      if (mode === 'To date') {
        check(
          Number.isInteger(n) && n > 0 && n !== 60 && n < 2958466,
          'Use serial days 1–2958465, excluding 60.'
        )
        return iso(epoch + (n - Number(n > 60)) * day)
      }
      const d = (date(s) - epoch) / day
      check(d >= 1, 'Use 1900 or later.')
      return String(d + Number(d >= 60))
    }
    case 'julian-date':
      return mode === 'To UTC'
        ? new Date(Math.round((n - 2440587.5) * day)).toISOString()
        : String(instant(s) / day + 2440587.5)
    case 'chat-time': {
      const t = Math.floor(instant(s) / 1000)
      return mode === 'Slack'
        ? '<!date^' + t + '^{date_short} {time}|' + s + '>'
        : ['t', 'T', 'd', 'D', 'f', 'F', 'R'].map((x) => '<t:' + t + ':' + x + '>').join('\n')
    }
    case 'locale-date': {
      const style = mode.toLowerCase() as 'full'
      check(
        Intl.DateTimeFormat.supportedLocalesOf(other.trim()).length,
        'Choose an available locale.'
      )
      return new Intl.DateTimeFormat(other.trim(), {
        timeZone: 'UTC',
        dateStyle: style,
        timeStyle: style
      }).format(instant(s))
    }
    case 'world-clock': {
      const t = instant(s),
        zones = other.trim().split(/\s+/)
      check(zones.length <= 50, 'Choose up to 50 zones.')
      return zones
        .map(
          (z) =>
            z +
            '  ' +
            new Intl.DateTimeFormat('en-GB', {
              timeZone: z,
              dateStyle: 'full',
              timeStyle: 'long'
            }).format(t)
        )
        .join('\n')
    }
  }
  const a = date(s),
    y = new Date(a).getUTCFullYear(),
    m = new Date(a).getUTCMonth()
  if (id === 'workday') {
    let d = Number(other),
      v = a
    check(
      other.trim() && Number.isInteger(d) && Math.abs(d) <= 100000,
      'Use up to 100000 weekdays.'
    )
    while (d) {
      v += Math.sign(d) * day
      if (weekday(v) < 5) d -= Math.sign(d)
    }
    check(
      new Date(v).getUTCFullYear() <= 9999 && new Date(v).getUTCFullYear() >= 1000,
      'Date out of range.'
    )
    return iso(v)
  }
  if (id === 'month-grid') {
    const grid = [
      ...Array(weekday(Date.UTC(y, m, 1))).fill('  '),
      ...Array.from({ length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }, (_, i) =>
        String(i + 1).padStart(2)
      )
    ]
    return (
      s.slice(0, 7) +
      '\nMo Tu We Th Fr Sa Su\n' +
      grid
        .map((v, i) => (i % 7 === 6 ? v + '\n' : v + ' '))
        .join('')
        .trimEnd()
    )
  }
  if (id === 'period') {
    const step = mode === 'Quarter' ? 3 : mode === 'Year' ? 12 : 1,
      start = Math.floor(m / step) * step
    const first = mode === 'Week' ? a - weekday(a) * day : Date.UTC(y, start, 1)
    return (
      iso(first) + ' – ' + iso(mode === 'Week' ? first + 6 * day : Date.UTC(y, start + step, 0))
    )
  }
  const end = date(other.trim())
  check(end >= a && end - a <= 36600 * day, 'Use an end date within the next 100 years.')
  const result: string[] = []
  for (let t = a; t <= end; t += mode === 'Weekly' ? 7 * day : day) {
    if ((id === 'business-days' || mode === 'Weekdays') && weekday(t) > 4) continue
    if (id === 'business-days' && t === end) break
    result.push(iso(t))
  }
  if (id === 'business-days') return String(result.length)
  return result.join('\n') || 'No matching dates.'
}
