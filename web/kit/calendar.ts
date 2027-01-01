import { dispatch, requireInput as check } from './operation'
import { run as verify } from './timestamp'
const day = 86400000
function date(text: string) {
  verify({ text, mode: 'ISO date', other: '', flags: '' })
  return new Date(text.trim())
}
function stamp(ms: number) {
  return new Date(ms).toISOString().split('T')[0]
}
function midnight(d: Date) {
  return Math.floor(+d / day) * day
}
function start(d: Date) {
  const v = new Date(d)
  v.setUTCMonth(0, 1)
  return midnight(v)
}
export const run = dispatch({
  zone: ({ text, other }) => {
    const d = date(text),
      zones = other.trim().split(/\s+/)
    check(zones.length <= 40, 'Enter up to 40 IANA time zones.')
    return zones
      .map(
        (timeZone) =>
          timeZone +
          '   ' +
          new Intl.DateTimeFormat('en-GB', {
            timeZone,
            dateStyle: 'medium',
            timeStyle: 'long'
          }).format(d)
      )
      .join('\n')
  },
  'date-diff': ({ text, other }) => {
    const t = +date(other) - Number(date(text))
    return [
      t / day + ' days',
      t / 3600000 + ' hours',
      t / 60000 + ' minutes',
      t / 1000 + ' seconds'
    ].join('\n')
  },
  'date-shift': ({ text, other, mode }) => {
    check(other.trim() && Number.isFinite(+other), 'Enter a signed amount.')
    return new Date(
      +date(text) +
        Number(other) *
          (mode === 'Days' ? day : mode === 'Hours' ? 3600000 : mode === 'Minutes' ? 60000 : 1000)
    ).toISOString()
  },
  week: ({ text }) => {
    const d = date(text),
      monday = midnight(d) - ((d.getUTCDay() + 6) % 7) * day,
      thu = new Date(monday + day * 3)
    const n = 1 + Math.floor((+thu - start(thu)) / (7 * day))
    return (
      thu.getUTCFullYear() +
      '-W' +
      String(n).padStart(2, '0') +
      '\n' +
      stamp(monday) +
      ' → ' +
      stamp(monday + 6 * day)
    )
  },
  ordinal: ({ text }) => {
    const d = date(text),
      current = midnight(d),
      next = new Date(start(d))
    next.setUTCFullYear(next.getUTCFullYear() + 1)
    return (
      'Day ' +
      (1 + (current - start(d)) / day) +
      '\n' +
      ((+next - current) / day - 1) +
      ' days remaining'
    )
  },
  duration: ({ text, mode }) => {
    const s = text.trim()
    if (mode === 'Seconds') {
      check(
        /^\d{1,12}(?:\.\d{1,3})?$/.test(s),
        'Use positive seconds with up to three decimal places.'
      )
      const ms = Math.round(+s * 1000)
      return (
        [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
          .map((x) => String(x).padStart(2, '0'))
          .join(':') +
        '.' +
        String(ms % 1000).padStart(3, '0')
      )
    }
    check(
      /^\d{1,9}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(s),
      'Use HH:MM:SS with optional milliseconds.'
    )
    const [h, m, v] = s.split(':').map(Number)
    return String(h * 3600 + m * 60 + v)
  },
  'http-date': ({ text, mode }) => {
    if (mode === 'ISO to HTTP') return date(text).toUTCString()
    const d = new Date(text)
    check(Number.isFinite(+d) && d.toUTCString() === text.trim(), 'Use a valid HTTP date in GMT.')
    return d.toISOString()
  }
})
