import { dispatch, requireInput as check } from './operation'
function num(s: string) {
  check(s.trim() && Number.isFinite(Number(s)), 'Enter finite numbers.')
  return +s
}
function numbers(text: string) {
  return text
    .trim()
    .split(/[,\s]+/)
    .map(num)
}
function count(s: string, max: number, min = 1) {
  const n = num(s)
  check(
    Number.isInteger(n) && n >= min && n <= max,
    'Expected an integer from ' + min + ' to ' + max + '.'
  )
  return n
}
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}
const romans: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I']
]
function roman(n: number) {
  let s = ''
  for (const [value, c] of romans)
    while (n >= value) {
      s += c
      n -= value
    }
  return s
}
function matrix(text: string) {
  const rows = text.trim().split(/\r?\n/).map(numbers)
  check(
    rows.length <= 100 &&
      rows[0].length <= 100 &&
      rows.every((row) => row.length === rows[0].length),
    'Use rectangular matrices up to 100 × 100.'
  )
  return rows
}
function transpose(rows: number[][]) {
  return rows[0].map((_, i) => rows.map((r) => r[i]))
}
function finite(n: number) {
  check(Number.isFinite(n), 'This calculation is outside the numeric range.')
  return n
}
export const run = dispatch({
  stats: ({ text }) => {
    const a = numbers(text).sort((x, y) => x - y),
      n = a.length,
      m = Math.floor(n / 2),
      avg = finite(a.reduce((acc, v) => acc + v / n, 0))
    return [
      'Count    ' + n,
      'Sum      ' + finite(a.reduce((s, x) => s + x, 0)),
      'Mean     ' + avg,
      'Median   ' + (n % 2 ? a[m] : (a[m] + a[m - 1]) / 2),
      'Min      ' + a[0],
      'Max      ' + a[n - 1],
      'Population σ   ' + finite(Math.sqrt(a.reduce((s, x) => s + (x - avg) ** 2 / n, 0)))
    ].join('\n')
  },
  percent: ({ text, other, mode }) => {
    const a = num(text),
      b = num(other)
    if (mode === 'A percent of B') return String(finite((a / 100) * b))
    const change = mode.startsWith('Change')
    check(change ? a : b, 'The denominator cannot be zero.')
    return Number(finite((change ? (b - a) / a : a / b) * 100).toPrecision(12)) + '%'
  },
  ratio: ({ text }) => {
    const pair = text.trim().split(/\s*[:/]\s*/)
    check(pair.length === 2, 'Enter a ratio like 16:9.')
    const [a, b] = pair.map((s) => count(s, Number.MAX_SAFE_INTEGER)),
      g = gcd(a, b)
    return a / g + ':' + b / g
  },
  gcd: ({ text }) => {
    const a = numbers(text)
    check(
      a.every((v) => Number.isSafeInteger(v) && v > 0),
      'Use positive safe integers.'
    )
    const lcm = a.reduce((x, y) => {
      const z = (x / gcd(x, y)) * y
      check(Number.isSafeInteger(z), 'LCM exceeds the safe integer range.')
      return z
    })
    return 'GCD  ' + a.reduce(gcd) + '\nLCM  ' + lcm
  },
  roman: ({ text }) => {
    let s = text.trim().toUpperCase()
    if (/^\d+$/.test(s)) return roman(count(s, 3999))
    const original = s
    let n = 0
    for (const [value, c] of romans)
      while (s.startsWith(c) && n <= 3999) {
        s = s.slice(c.length)
        n += value
      }
    check(
      n && n <= 3999 && roman(n) === original,
      'Use a canonical Roman numeral from I to MMMCMXCIX.'
    )
    return String(n)
  },
  float: ({ text, mode }) => {
    const single = mode === 'Float32',
      arr = new Uint8Array(single ? 4 : 8),
      v = new DataView(arr.buffer)
    if (single) v.setFloat32(0, num(text))
    else v.setFloat64(0, num(text))
    const bits = Array.from(arr, (x) => x.toString(2).padStart(8, '0')).join(''),
      pos = single ? 9 : 12
    return [
      'Stored    ' + (single ? v.getFloat32(0) : v.getFloat64(0)).toPrecision(single ? 10 : 17),
      'Hex       ' + Array.from(arr, (x) => x.toString(16).padStart(2, '0')).join(''),
      'Sign      ' + bits[0],
      'Exponent  ' + bits.slice(1, pos),
      'Fraction  ' + bits.slice(pos)
    ].join('\n')
  },
  range: ({ text, mode }) => {
    const a = numbers(text),
      [start, end, step] = a,
      n = Math.floor((end - start) / step) + 1
    check(
      a.length === 3 && a.every(Number.isSafeInteger) && step && n > 0 && n <= 20000,
      'Use start, end and nonzero signed step for up to 20,000 integers.'
    )
    const list = Array.from({ length: n }, (_, i) => start + i * step)
    return mode === 'JSON' ? JSON.stringify(list) : list.join(mode === 'CSV' ? ',' : '\n')
  },
  round: ({ text, other, mode }) => {
    const digits = count(other, 12, 0),
      k = 10 ** digits
    return numbers(text)
      .map((x) =>
        (
          finite(
            (mode === 'Nearest' ? Math.round : mode === 'Floor' ? Math.floor : Math.ceil)(x * k)
          ) / k
        ).toFixed(digits)
      )
      .join('\n')
  },
  random: ({ text, other }) => {
    const nums = numbers(text),
      [a, b] = nums
    check(
      nums.length === 2 && nums.every(Number.isSafeInteger) && a <= b && b - a < 2 ** 32,
      'Use two ordered integer bounds spanning at most 2³² values.'
    )
    const range = b - a + 1,
      limit = 2 ** 32 - (2 ** 32 % range),
      buf = new Uint32Array(1)
    return Array.from({ length: count(other, 5000) }, () => {
      do {
        crypto.getRandomValues(buf)
      } while (buf[0] >= limit)
      return a + (buf[0] % range)
    }).join('\n')
  },
  matrix: ({ text, other, mode }) => {
    const a = matrix(text)
    if (mode === 'Transpose')
      return transpose(a)
        .map((r) => r.join(' '))
        .join('\n')
    const b = transpose(matrix(other))
    check(a[0].length === b[0].length, 'The first column count must equal the second row count.')
    return a
      .map((row) => b.map((col) => finite(row.reduce((s, v, i) => s + v * col[i], 0))).join(' '))
      .join('\n')
  }
})
