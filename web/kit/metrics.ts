import { type Operation, requireInput as check } from './operation'
function data(s: string) {
  const a = s
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  check(
    s.trim() && a.length <= 20000 && a.every(Number.isFinite),
    'Use up to 20,000 finite numbers.'
  )
  return a
}
function fmt(n: number) {
  check(Number.isFinite(n), 'Check for division by zero or numeric overflow.')
  return String(Number(n.toPrecision(12)))
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const mean = (v: number[]) => sum(v) / v.length
const rms = (v: number[]) => Math.sqrt(mean(v.map((x) => x * x)))
const center = (v: number[]) => {
  const m = mean(v)
  return v.map((x) => x - m)
}
const report = (obj: Record<string, number>) =>
  Object.entries(obj)
    .map(([label, n]) => label + '  ' + fmt(n))
    .join('\n')
function whole(x: number, min = 1, max = Number.MAX_SAFE_INTEGER) {
  check(
    Number.isSafeInteger(x) && x >= min && x <= max,
    'Use an integer from ' + min + ' to ' + max + '.'
  )
  return x
}
const power = (n: number) => {
  const k = Math.log2(whole(n))
  check(Number.isInteger(k), 'Use powers of two.')
  return k
}
export const run: Operation = ({ text, other, mode, id }) => {
  const v = data(text),
    lo = Math.min(...v),
    hi = Math.max(...v),
    n = v.length
  const [a, b, c, d] = v
  const use = (k: number) => check(n === k, 'Enter exactly ' + k + ' values.')
  const positive = () => check(lo > 0, 'Use positive numbers.')
  const series = (values: number[]) => values.map(fmt).join('\n')
  switch (id) {
    case 'geometric':
      positive()
      return fmt(Math.exp(mean(v.map(Math.log))))
    case 'harmonic':
      positive()
      return fmt(1 / mean(v.map((x) => 1 / x)))
    case 'rms':
      return report({ RMS: rms(v), Peak: Math.max(...v.map(Math.abs)) })
    case 'z-scores': {
      const centered = center(v),
        sd = rms(centered)
      return series(centered.map((x) => x / sd))
    }
    case 'normalize-range':
      return series(v.map((x) => (x - lo) / (hi - lo)))
    case 'quartile': {
      v.sort((x, y) => x - y)
      const q = (p: number) => {
        const i = (n - 1) * p,
          k = Math.floor(i)
        return v[k] + (i - k) * (v[Math.ceil(i)] - v[k])
      }
      const Q1 = q(0.25),
        Q3 = q(0.75),
        IQR = Q3 - Q1,
        lower = Q1 - 1.5 * IQR,
        upper = Q3 + 1.5 * IQR
      return (
        report({ Q1, Q3, IQR, lower, upper }) +
        '\nOutliers  ' +
        (v.filter((x) => x < lower || x > upper).join(', ') || 'None')
      )
    }
    case 'histogram': {
      const size = whole(Number(other), 1, 100)
      check(lo < hi, 'Use distinct values.')
      const bins = Array<number>(size).fill(0),
        step = (hi - lo) / size
      for (const x of v) bins[Math.min(size - 1, Math.floor((x - lo) / step))]++
      return bins
        .map(
          (count, i) =>
            '[' +
            fmt(lo + i * step) +
            ', ' +
            fmt(lo + (i + 1) * step) +
            (i === size - 1 ? ']' : ')') +
            '  ' +
            count
        )
        .join('\n')
    }
    case 'ema': {
      const alpha = Number(other)
      check(other.trim() && alpha >= 0 && alpha <= 1, 'Use an alpha between 0 and 1.')
      const out = [a]
      for (let i = 1; i < n; i++) out.push(alpha * v[i] + (1 - alpha) * out[i - 1])
      return series(out)
    }
    case 'series-change':
      check(n >= 2, 'Use at least two values.')
      return v
        .slice(1)
        .map(
          (x, i) =>
            fmt(x - v[i]) + '  ' + (v[i] ? fmt((100 * (x - v[i])) / v[i]) + '%' : 'undefined')
        )
        .join('\n')
    case 'entropy': {
      const total = sum(v)
      check(lo >= 0 && total > 0, 'Use nonnegative counts with a positive total.')
      return fmt(-sum(v.filter(Boolean).map((x) => (x / total) * Math.log2(x / total)))) + ' bits'
    }
    case 'confusion': {
      use(4)
      for (const x of v) whole(x, 0)
      const ratio = (x: number, y: number) => (y ? fmt(x / y) : 'undefined')
      return [
        'Accuracy  ' + ratio(a + c, sum(v)),
        'Precision  ' + ratio(a, a + b),
        'Recall  ' + ratio(a, a + d),
        'F1  ' + ratio(2 * a, 2 * a + b + d)
      ].join('\n')
    }
    case 'polygon-area': {
      check(n >= 6 && n % 2 === 0, 'Enter at least three XY pairs.')
      let area = 0
      for (let i = 0; i < n; i += 2) area += v[i] * v[(i + 3) % n] - v[i + 1] * v[(i + 2) % n]
      return fmt(Math.abs(area) / 2)
    }
    case 'coordinate': {
      use(2)
      if (mode === 'To polar')
        return report({ Radius: Math.hypot(a, b), Degrees: (Math.atan2(b, a) * 180) / Math.PI })
      return report({ X: a * Math.cos((b * Math.PI) / 180), Y: a * Math.sin((b * Math.PI) / 180) })
    }
    case 'triangle': {
      use(3)
      positive()
      const s = sum(v) / 2
      check(hi < s, 'The two shorter sides must exceed the longest side together.')
      const angle = (x: number, y: number, z: number) =>
        (Math.acos((y * y + z * z - x * x) / (2 * y * z)) * 180) / Math.PI
      return report({
        Area: Math.sqrt(s * (s - a) * (s - b) * (s - c)),
        Perimeter: s * 2,
        'A°': angle(a, b, c),
        'B°': angle(b, a, c),
        'C°': angle(c, b, a)
      })
    }
    case 'complex': {
      use(4)
      const den = c * c + d * d
      const [real, imaginary] =
        mode === 'Multiply'
          ? [a * c - b * d, a * d + b * c]
          : mode === 'Divide'
            ? [(a * c + b * d) / den, (b * c - a * d) / den]
            : mode === 'Add'
              ? [a + c, b + d]
              : [a - c, b - d]
      return report({ real, imaginary })
    }
    case 'sequence':
      use(3)
      return series(
        Array.from({ length: whole(c, 1, 10000) }, (_, i) =>
          mode === 'Geometric' ? a * b ** i : a + b * i
        )
      )
    case 'byte-align': {
      use(2)
      whole(a, 0)
      whole(b)
      const size = whole(Math.ceil(a / b) * b, 0)
      return report({ Bytes: size, Padding: size - a })
    }
    case 'audio-size':
      use(4)
      positive()
      return fmt((a * b * c * d) / 8) + ' bytes'
    case 'video-size-estimate':
      use(2)
      positive()
      return fmt((a * b) / 8) + ' MB'
    case 'little-law':
      use(2)
      positive()
      return fmt((a * b) / 1000) + ' average requests in flight'
    case 'bundle-budget': {
      const limit = whole(Number(other))
      for (const x of v) whole(x, 0)
      return report({
        'Total bytes': sum(v),
        'Bytes remaining': limit - sum(v),
        'Used %': (sum(v) / limit) * 100
      })
    }
    case 'cache-size': {
      use(4)
      const offset = power(c),
        index = power(b / (c * whole(d))),
        tag = whole(a, 1, 128) - index - offset
      check(tag >= 0, 'Increase the address width.')
      return report({ tag, index, offset })
    }
    case 'partition': {
      use(3)
      const bits = whole(a, 1, 128) - power(b)
      check(bits >= 0, 'Use a smaller page size.')
      const pages = 1n << BigInt(bits)
      return 'Pages  ' + pages + '\nTable bytes  ' + pages * BigInt(whole(c))
    }
    case 'resistor-parallel':
      positive()
      return report({ 'Parallel Ω': 1 / sum(v.map((x) => 1 / x)), 'Series Ω': sum(v) })
    case 'voltage-divider':
      use(3)
      check(b > 0 && c > 0, 'Use positive resistances.')
      return fmt((a * c) / (b + c)) + ' V'
    case 'rc-time': {
      use(2)
      positive()
      const t = (a * b) / 1e6
      return report({ 'Time constant (s)': t, 'Cutoff (Hz)': 1 / (2 * Math.PI * t) })
    }
  }
  const w = data(other)
  check(w.length === n, 'Use two series of the same length.')
  const delta = v.map((x, i) => x - w[i])
  if (id === 'cross-product') {
    use(3)
    return series([b * w[2] - c * w[1], c * w[0] - a * w[2], a * w[1] - b * w[0]])
  }
  if (id === 'vector-distance')
    return report({
      Euclidean: Math.hypot(...delta),
      Manhattan: sum(delta.map(Math.abs)),
      Maximum: Math.max(...delta.map(Math.abs))
    })
  if (id === 'prediction-error')
    return report({
      MAE: mean(delta.map(Math.abs)),
      MSE: mean(delta.map((x) => x * x)),
      RMSE: rms(delta)
    })
  const x = id === 'correlation' ? center(v) : v,
    y = id === 'correlation' ? center(w) : w
  const dot = sum(x.map((z, i) => z * y[i]))
  return fmt(id === 'dot-product' ? dot : dot / (Math.hypot(...x) * Math.hypot(...y)))
}
