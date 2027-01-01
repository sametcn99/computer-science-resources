import { parse } from './records'
import { type Operation, requireInput as check } from './operation'
function num(s: string) {
  const x = Number(s)
  check(s?.trim() && Number.isFinite(x), 'Use finite numbers.')
  return x
}
function nums(s: string, n?: number) {
  const a = s
    .trim()
    .split(/[\s,]+/)
    .map(num)
  check(!n || a.length === n, 'Expected ' + n + ' values.')
  return a
}
function integer(s: string, min = 0, max = 100000) {
  const x = num(s)
  check(
    Number.isInteger(x) && x >= min && x <= max,
    'Use an integer between ' + min + ' and ' + max + '.'
  )
  return x
}
function pos(s: string) {
  const x = num(s)
  check(x > 0, 'Use a positive value.')
  return x
}
function share(s: string) {
  const x = num(s)
  check(x >= 0 && x <= 100, 'Use a percentage from 0 through 100.')
  return x / 100
}
function f(x: number) {
  check(Number.isFinite(x), 'Result outside the supported range.')
  return String(Number(x.toPrecision(12)))
}
function unsigned(s: string) {
  check(/^\d{1,4000}$/.test(s), 'Use unsigned decimal integers up to 4,000 digits.')
  return BigInt(s)
}
function sum(a: number[]) {
  return a.reduce((v, x) => v + x, 0)
}
function gcd(a: bigint, b: bigint) {
  while (b) {
    const t = a % b
    a = b
    b = t
  }
  return a < 0n ? -a : a
}
function fraction(s: string) {
  check(/^-?\d{1,500}(?:\/[1-9]\d{0,499})?$/.test(s.trim()), 'Use a/b with a positive denominator.')
  const [a, b = 1n] = s.trim().split('/').map(BigInt)
  return [a, b]
}
export const run: Operation = ({ id, text, other, mode }) => {
  switch (id) {
    case 'binary-search': {
      const a = nums(text),
        x = num(other),
        log = []
      check(
        a.every((v, i) => !i || a[i - 1] <= v),
        'Sort the array first.'
      )
      let lo = 0,
        hi = a.length - 1
      while (lo <= hi) {
        const m = Math.floor((lo + hi) / 2)
        log.push('[' + lo + ', ' + hi + ']  a[' + m + '] = ' + a[m])
        if (a[m] === x) return log.join('\n') + '\nFound at zero-based index ' + m
        if (a[m] < x) lo = m + 1
        else hi = m - 1
      }
      return log.join('\n') + '\nNot found. Insert at index ' + lo
    }
    case 'sort-trace': {
      const a = nums(text)
      check(a.length <= 36, 'Use up to 36 numbers.')
      const log = [a.join('  ')]
      function swap(i: number, j: number) {
        ;[a[i], a[j]] = [a[j], a[i]]
        log.push(a.join('  '))
      }
      for (let i = 0; i < a.length; i++) {
        if (mode === 'Selection') {
          let min = i
          for (let j = i + 1; j < a.length; j++) if (a[j] < a[min]) min = j
          if (min !== i) swap(i, min)
        } else if (mode === 'Bubble') {
          for (let j = 1; j < a.length - i; j++) if (a[j - 1] > a[j]) swap(j - 1, j)
        } else for (let j = i; j > 0 && a[j - 1] > a[j]; j--) swap(j - 1, j)
      }
      return log.map((s, i) => String(i).padStart(3) + '  ' + s).join('\n')
    }
    case 'stack':
    case 'fifo': {
      const a: string[] = [],
        fifo = id === 'fifo'
      check(text.length <= 3000, 'Use fewer instructions.')
      const log = text
        .trim()
        .split(/\r?\n/)
        .map((s) => {
          const [cmd, ...value] = s.trim().split(/\s+/)
          let v = ''
          if (cmd === (fifo ? 'enqueue' : 'push') && value.length) a.push(value.join(' '))
          else if (cmd === 'peek' || cmd === (fifo ? 'dequeue' : 'pop')) {
            check(a.length, 'The collection is empty.')
            v = cmd === 'peek' ? (fifo ? a[0] : a.at(-1)!) : fifo ? a.shift()! : a.pop()!
          } else throw Error()
          return s + '  →  ' + v + '  [' + a.join(', ') + ']'
        })
      return log.join('\n')
    }
    case 'postfix': {
      const a: number[] = []
      for (const t of text.trim().split(/\s+/)) {
        if (!['+', '-', '*', '/', '%', '^'].includes(t)) {
          a.push(num(t))
          continue
        }
        check(a.length > 1, 'Each operator requires two values.')
        const b = a.pop()!,
          x = a.pop()!
        const value =
          t === '+'
            ? x + b
            : t === '-'
              ? x - b
              : t === '*'
                ? x * b
                : t === '/'
                  ? x / b
                  : t === '%'
                    ? x % b
                    : x ** b
        check(Number.isFinite(value), 'The calculation has no finite result.')
        a.push(value)
      }
      check(a.length === 1, 'Use one complete expression.')
      return f(a[0])
    }
    case 'base-bytes': {
      const s = text.replace(/\s/g, ''),
        n = Number.parseInt(mode, 10) / 4
      check(s.length % n === 0 && /^[0-9a-f]+$/i.test(s), 'Enter complete words of HEX bytes.')
      const out = []
      for (let i = 0; i < s.length; i += n)
        out.push(
          s
            .slice(i, i + n)
            .match(/../g)!
            .reverse()
            .join('')
        )
      return out.join(' ')
    }
    case 'bits': {
      const p = text.trim().split(/\s+/)
      check(p.length === 2, 'Use two integers.')
      const [a, b] = p.map(unsigned)
      return 'AND  ' + (a & b) + '\nOR   ' + (a | b) + '\nXOR  ' + (a ^ b)
    }
    case 'signed-bits': {
      const n = integer(other, 1, 4096),
        s = text.trim()
      if (mode === 'To bits') {
        check(/^-?\d{1,1300}$/.test(s), 'Use a decimal integer.')
        const a = BigInt(s)
        check(BigInt.asIntN(n, a) === a, 'Value does not fit this width.')
        return BigInt.asUintN(n, a).toString(2).padStart(n, '0')
      }
      check(/^[01]+$/.test(s) && s.length === n, 'Match the specified width exactly.')
      return String(BigInt.asIntN(n, BigInt('0b' + s)))
    }
    case 'popcount': {
      const s = unsigned(text.trim()).toString(2)
      return (
        'Bits  ' +
        s.length +
        '\nSet bits  ' +
        s.replaceAll('0', '').length +
        '\nTrailing zeros  ' +
        (s === '0' ? 'undefined' : s.length - s.lastIndexOf('1') - 1)
      )
    }
    case 'gray-code': {
      const s = text.trim()
      check(/^[01]+$/.test(s), 'Use binary digits.')
      let last = 0
      return [...s]
        .map((v) => {
          const n = last ^ Number(v)
          last = mode === 'Encode' ? Number(v) : n
          return n
        })
        .join('')
    }
    case 'hamming': {
      const a = [...text],
        b = [...other]
      check(a.length === b.length, 'Use equal lengths.')
      return String(a.filter((v, i) => v !== b[i]).length)
    }
    case 'logic': {
      const a = nums(text, 2)
      check(
        a.every((x) => x === 0 || x === 1),
        'Use 0 or 1.'
      )
      return (
        'A B AND OR XOR NAND NOR XNOR\n' +
        (mode === 'One pair'
          ? [a]
          : [
              [0, 0],
              [0, 1],
              [1, 0],
              [1, 1]
            ]
        )
          .map(([x, y]) =>
            [x, y, x & y, x | y, x ^ y, 1 - (x & y), 1 - (x | y), 1 - (x ^ y)].join('  ')
          )
          .join('\n')
      )
    }
    case 'rle': {
      if (mode === 'Encode') {
        const a: [string, number][] = []
        for (const c of text) {
          const last = a.at(-1)
          if (last && last[0] === c) last[1]++
          else a.push([c, 1])
        }
        return JSON.stringify(a)
      }
      const a = parse(text)
      check(Array.isArray(a), 'Use a JSON array of runs.')
      let length = 0
      return a
        .map((v) => {
          check(
            Array.isArray(v) &&
              v.length === 2 &&
              typeof v[0] === 'string' &&
              [...v[0]].length === 1 &&
              typeof v[1] === 'number' &&
              Number.isInteger(v[1]) &&
              v[1] > 0,
            'Use [character, count] pairs.'
          )
          length += v[0].length * v[1]
          check(length <= 250000, 'Decoded result is too long.')
          return v[0].repeat(v[1])
        })
        .join('')
    }
    case 'fibonacci': {
      const n = integer(text, 1, 2500)
      let a = 0n,
        b = 1n
      const values = []
      for (let i = 0; i < n; i++) {
        values.push(a)
        ;[a, b] = [b, a + b]
      }
      return values.join('\n')
    }
    case 'factorial': {
      const n = integer(text, 0, 5000)
      let v = 1n
      for (let i = 2; i <= n; i++) v *= BigInt(i)
      return String(v)
    }
    case 'combinations': {
      const t = text.trim().split(/\s+/)
      check(t.length === 2, 'Use n k.')
      const n = integer(t[0], 0, 5000),
        k = integer(t[1], 0, n)
      let c = 1n,
        p = 1n
      for (let i = 0; i < k; i++) {
        p *= BigInt(n - i)
        c = (c * BigInt(n - i)) / BigInt(i + 1)
      }
      return 'Combinations  ' + c + '\nPermutations  ' + p
    }
    case 'pascal': {
      const n = integer(text, 1, 160)
      let a = [1n]
      const out = []
      for (let i = 0; i < n; i++) {
        out.push(a.join(' '))
        a = [1n, ...a.slice(1).map((v, j) => v + a[j]), 1n]
      }
      return out.join('\n')
    }
    case 'fraction': {
      const [a, b] = fraction(text),
        [c, d] = fraction(other)
      const [x, y] =
        mode === 'Add'
          ? [a * d + c * b, b * d]
          : mode === 'Subtract'
            ? [a * d - c * b, b * d]
            : mode === 'Multiply'
              ? [a * c, b * d]
              : [a * d, b * c]
      check(y, 'Cannot divide by zero.')
      const g = gcd(x, y) * (y < 0n ? -1n : 1n)
      return y / g === 1n ? String(x / g) : x / g + '/' + y / g
    }
    case 'quadratic': {
      const [a, b, c] = nums(text, 3)
      check(a, 'The quadratic coefficient cannot be zero.')
      const d = b * b - 4 * a * c
      return d >= 0
        ? [f((-b + Math.sqrt(d)) / (2 * a)), f((-b - Math.sqrt(d)) / (2 * a))].join('\n')
        : f(-b / (2 * a)) + ' ± ' + f(Math.sqrt(-d) / (2 * Math.abs(a))) + 'i'
    }
    case 'interpolation': {
      const [a, b, c, d] = nums(text, 4)
      check(a !== b, 'Input bounds must differ.')
      return f(c + ((num(other) - a) * (d - c)) / (b - a))
    }
    case 'vectors': {
      const a = nums(text),
        b = nums(other, a.length),
        dot = sum(a.map((v, i) => v * b[i])),
        norm = (v: number[]) => Math.sqrt(sum(v.map((x) => x * x))),
        k = norm(a) * norm(b)
      return (
        'Dot product  ' +
        f(dot) +
        '\nDistance  ' +
        f(norm(a.map((x, i) => x - b[i]))) +
        '\nNorms  ' +
        f(norm(a)) +
        ' and ' +
        f(norm(b)) +
        '\nAngle  ' +
        (k ? f((Math.acos(Math.min(1, Math.max(-1, dot / k))) * 180) / Math.PI) + '°' : 'undefined')
      )
    }
    case 'linear-regression': {
      const pairs = text
          .trim()
          .split(/\r?\n/)
          .map((s) => nums(s, 2)),
        x = sum(pairs.map((v) => v[0])) / pairs.length,
        y = sum(pairs.map((v) => v[1])) / pairs.length
      let xx = 0,
        xy = 0,
        yy = 0
      for (const [a, b] of pairs) {
        xx += (a - x) ** 2
        xy += (a - x) * (b - y)
        yy += (b - y) ** 2
      }
      check(xx, 'Use distinct x values.')
      return (
        'Slope  ' +
        f(xy / xx) +
        '\nIntercept  ' +
        f(y - (x * xy) / xx) +
        '\nR²  ' +
        (yy ? f((xy * xy) / (xx * yy)) : 'undefined')
      )
    }
    case 'percentiles': {
      const a = nums(text).sort((x, y) => x - y)
      return nums(other)
        .map((q) => {
          const x = share(String(q)) * (a.length - 1),
            i = Math.floor(x)
          return 'P' + q + '  ' + f(a[i] + (a[Math.ceil(x)] - a[i]) * (x - i))
        })
        .join('\n')
    }
    case 'moving-average': {
      const a = nums(text),
        n = integer(other, 1, a.length)
      let total = 0
      return a
        .flatMap((v, i) => {
          total += v - (a[i - n] ?? 0)
          return i < n - 1 ? [] : [f(total / n)]
        })
        .join('\n')
    }
    case 'weighted-mean': {
      const a = nums(text),
        b = nums(other, a.length)
      check(b.every((v) => v >= 0) && sum(b) > 0, 'Use nonnegative weights with a positive total.')
      return f(sum(a.map((x, i) => x * b[i])) / sum(b))
    }
    case 'cumulative': {
      let total = 0
      const a = nums(text)
      return (
        mode === 'Cumulative sum'
          ? a.map((v) => {
              total += v
              return f(total)
            })
          : a.slice(1).map((v, i) => f(v - a[i]))
      ).join('\n')
    }
    case 'scientific': {
      const x = num(text)
      const n = x ? Math.floor(Math.log10(Math.abs(x)) / 3) * 3 : 0
      return 'Scientific  ' + x.toExponential() + '\nEngineering  ' + f(x / 10 ** n) + 'e' + n
    }
    case 'transfer-time':
      return f((pos(text) * 8) / pos(other)) + ' seconds'
    case 'frame-time':
      return f(1000 / pos(text)) + (mode === 'Frames per second' ? ' ms' : ' FPS')
    case 'storage-estimate':
      return f((pos(text) * pos(other)) / 8000) + ' MB'
    case 'pixel-size': {
      const [w, h] = nums(text, 2)
      check(
        [w, h].every((v) => v > 0 && Number.isSafeInteger(v)),
        'Use integer pixel dimensions.'
      )
      return f(Math.ceil((w * h * integer(other, 1, 256)) / 8)) + ' bytes'
    }
    case 'ohm': {
      const v = num(text),
        r = pos(other)
      return 'Current  ' + f(v / r) + ' A\nPower  ' + f((v * v) / r) + ' W'
    }
    case 'rate-limit': {
      const r = pos(text) / pos(other)
      return f(r) + ' req/s\n' + f(r * 60) + ' req/min\n' + f(1000 / r) + ' ms between requests'
    }
    case 'amdahl': {
      const p = share(text)
      return f(1 / (1 - p + p / integer(other, 1))) + '×'
    }
    case 'cache-math': {
      const [a, b] = nums(text, 2),
        miss = 1 - share(other)
      check(a >= 0 && b >= 0, 'Use nonnegative timings.')
      return 'Miss rate  ' + f(miss * 100) + '%\nAverage  ' + f(a + miss * b) + ' ns'
    }
    case 'availability': {
      const s = (1 - share(text)) * pos(other) * 86400
      return (
        'Allowed downtime\n' +
        f(s) +
        ' seconds\n' +
        f(s / 60) +
        ' minutes\n' +
        f(s / 3600) +
        ' hours'
      )
    }
    default:
      throw Error()
  }
}
