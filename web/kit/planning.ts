import cronstrue from 'cronstrue'
import { date, instant } from './clockwork'
import { type Operation, requireInput as check } from './operation'
const day = 86400000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const pad = (v: number) => String(v).padStart(2, '0')
function integer(s: string, lo: number, hi: number) {
  const n = Number(s)
  check(
    s?.trim() && Number.isSafeInteger(n) && n >= lo && n <= hi,
    'Enter a whole number from ' + lo + ' to ' + hi + '.'
  )
  return n
}
function shift(ms: number, months: number) {
  const d = new Date(ms),
    first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1),
    end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months + 1, 0))
  check(
    new Date(first).getUTCFullYear() >= 1000 && end.getUTCFullYear() <= 9999,
    'Keep the year between 1000 and 9999.'
  )
  return first + (Math.min(d.getUTCDate(), end.getUTCDate()) - 1) * day
}
function hour(s: string) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s)
  check(m, 'Use HH:MM.')
  return [+m[1], +m[2]]
}
export const run: Operation = ({ id, text, mode, other }) => {
  const s = text.trim(),
    [first, second] = other.trim().split(/\s+/)
  switch (id) {
    case 'cron-human':
      check(s.length <= 200 && s.split(/\s+/).length === 5, 'Enter five fields.')
      return cronstrue.toString(s, { use24HourTimeFormat: true, throwExceptionOnParseError: true })
    case 'cron-build': {
      const [h, m] = hour(s)
      return (
        m +
        ' ' +
        h +
        ' ' +
        (
          {
            'Every day': '* * *',
            Weekdays: '* * 1-5',
            Weekends: '* * 0,6',
            'Every Monday': '* * 1',
            'First of month': '1 * *'
          } as Record<string, string>
        )[mode]
      )
    }
    case 'week-date': {
      const parts = /^([1-9]\d{3})-W(\d\d)-([1-7])$/.exec(s)
      check(parts, 'Use an ISO week date like 2027-W01-1.')
      const monday = (y: number) => {
        const d = new Date(Date.UTC(y, 0, 4))
        return d.getTime() - day * ((d.getUTCDay() + 6) % 7)
      }
      const ms =
        monday(+parts[1]) + ((integer(parts[2], 1, 53) - 1) * 7 + Number(parts[3]) - 1) * day
      check(ms < monday(+parts[1] + 1), 'No such week in this ISO year.')
      return iso(ms)
    }
    case 'epoch-precision': {
      check(/^-?\d{1,25}$/.test(s), 'Enter integer time units.')
      const labels = ['Nanoseconds', 'Microseconds', 'Milliseconds', 'Seconds']
      const ns = BigInt(s) * 1000n ** BigInt(labels.indexOf(mode))
      return labels
        .map((label, i) => {
          const str = String(ns < 0 ? -ns : ns).padStart(i * 3 + 1, '0')
          return (
            label +
            '  ' +
            (ns < 0 ? '-' : '') +
            (i ? (str.slice(0, -3 * i) + '.' + str.slice(-3 * i)).replace(/\.?0+$/, '') : str)
          )
        })
        .join('\n')
    }
    case 'epoch-snowflake': {
      check(/^\d{1,20}$/.test(s) && BigInt(s) < 2n ** 64n, 'Enter an unsigned 64-bit Snowflake.')
      const n = BigInt(s)
      return JSON.stringify(
        {
          created: new Date(Number(n >> 22n) + 1420070400000).toISOString(),
          worker: Number((n >> 17n) & 31n),
          process: Number((n >> 12n) & 31n),
          sequence: Number(n & 4095n)
        },
        null,
        2
      )
    }
    case 'time-12': {
      if (mode === '12 to 24') {
        const m = /^(0?[1-9]|1[012]):([0-5]\d)\s*(AM|PM)$/i.exec(s)
        check(m, 'Use a time like 5:30 PM.')
        return pad((+m[1] % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0)) + ':' + m[2]
      }
      const [h, m] = hour(s)
      return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM')
    }
    case 'day-progress': {
      const [h, m] = hour(s),
        n = 60 * h + m
      return (
        (n / 14.4).toFixed(2) +
        '% elapsed\n' +
        n +
        ' minutes elapsed\n' +
        (1440 - n) +
        ' minutes remaining'
      )
    }
    case 'timecode': {
      const fps = integer(other, 1, 240)
      if (mode === 'Timecode to frames') {
        const parts = s.split(':')
        check(parts.length === 4, 'Use HH:MM:SS:FF.')
        const [h, m, n, f] = parts.map((x, i) => integer(x, 0, [1000000, 59, 59, fps - 1][i]))
        return String(((h * 60 + m) * 60 + n) * fps + f)
      }
      const frame = integer(s, 0, 1e12),
        sec = Math.floor(frame / fps)
      return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60, frame % fps]
        .map(pad)
        .join(':')
    }
    case 'time-bucket': {
      const unit =
        mode === 'Hour' ? 3600000 : mode === 'Minute' ? 60000 : mode === 'Day' ? day : 900000
      const groups = new Map<number, number>()
      for (const v of s.split(/\r?\n/)) {
        const k = Math.floor(instant(v) / unit) * unit
        groups.set(k, (groups.get(k) ?? 0) + 1)
      }
      return [...groups]
        .sort(([a], [b]) => a - b)
        .map(([ms, n]) => new Date(ms).toISOString() + '  ' + n)
        .join('\n')
    }
    case 'time-offset': {
      const m = /^([+-])(\d\d):([0-5]\d)$/.exec(first)
      check(m && +m[2] <= 23, 'Use an offset such as +03:00.')
      return (
        new Date(instant(s) + (m[1] === '+' ? 1 : -1) * (60 * +m[2] + +m[3]) * 60000)
          .toISOString()
          .slice(0, -1) + first
      )
    }
    case 'calendar-ics': {
      const start = instant(first),
        end = instant(second ?? '')
      check(end > start && s, 'Use a title and an end after the start.')
      const stamp = (v: number) => new Date(v).toISOString().replace(/[-:]|\.\d{3}/g, '')
      const title = s
        .replaceAll('\\', '\\\\')
        .replace(/([;,])/g, '\\$1')
        .replace(/\r\n?|\n/g, '\\n')
      check(new TextEncoder().encode(title).length <= 66, 'Use a title of at most 66 UTF-8 bytes.')
      return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//CSBuddy//Toolbox//EN',
        'BEGIN:VEVENT',
        'UID:' + crypto.randomUUID() + '@csbuddy.dev',
        'DTSTAMP:' + stamp(Date.now()),
        'DTSTART:' + stamp(start),
        'DTEND:' + stamp(end),
        'SUMMARY:' + title,
        'END:VEVENT',
        'END:VCALENDAR',
        ''
      ].join('\r\n')
    }
  }
  const start = date(s),
    d = new Date(start),
    month = d.getUTCMonth(),
    year = d.getUTCFullYear()
  if (id === 'month-shift') return iso(shift(start, integer(other, -108000, 108000)))
  if (id === 'date-calendar')
    return [
      d.toLocaleDateString('en', { timeZone: 'UTC', weekday: 'long' }),
      'First  ' + iso(Date.UTC(year, month, 1)),
      'Last  ' + iso(Date.UTC(year, month + 1, 0)),
      'Days left in year  ' + (Date.UTC(year, 11, 31) - start) / day
    ].join('\n')
  if (id === 'date-quarter') {
    const relative = (month - integer(other, 1, 12) + 13) % 12,
      firstMonth = month - (relative % 3)
    return (
      'Q' +
      (1 + Math.floor(relative / 3)) +
      '  ' +
      iso(Date.UTC(year, firstMonth, 1)) +
      ' – ' +
      iso(Date.UTC(year, firstMonth + 3, 0))
    )
  }
  const end = date(first),
    days = (end - start) / day + 1
  check(days > 0, 'The end cannot precede the start.')
  if (id === 'age') {
    const b = new Date(end)
    let months = (b.getUTCFullYear() - year) * 12 + b.getUTCMonth() - month
    if (shift(start, months) > end) months--
    return (
      Math.floor(months / 12) +
      ' years, ' +
      (months % 12) +
      ' months, ' +
      (end - shift(start, months)) / day +
      ' days'
    )
  }
  if (id === 'date-weekdays') {
    const counts = Array(7).fill(Math.floor(days / 7))
    for (let i = 0; i < days % 7; i++) counts[(d.getUTCDay() + i) % 7]++
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      .map((k, i) => k + '  ' + counts[i])
      .join('\n')
  }
  const n = integer(second, 1, 10000)
  if (id === 'date-random')
    return Array.from({ length: n }, () =>
      iso(start + Math.floor(Math.random() * days) * day)
    ).join('\n')
  check(days / n <= 10000, 'Use at most 10,000 ranges.')
  return Array.from(
    { length: Math.ceil(days / n) },
    (_, i) => iso(start + i * n * day) + ' – ' + iso(Math.min(end, start + ((i + 1) * n - 1) * day))
  ).join('\n')
}
