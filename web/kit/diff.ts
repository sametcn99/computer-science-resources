import { type Operation, requireInput } from './operation'
export const run: Operation = ({ text, other, mode, options }) => {
  const split = (s: string) =>
    !s
      ? []
      : options?.format === 'Characters'
        ? Array.from(
            new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s),
            (v) => v.segment
          )
        : options?.format === 'Words'
          ? s.trim().split(/\s+/)
          : s.split(/\r?\n/)
  const a = split(text),
    b = split(other)
  const stride = b.length + 1,
    count = (a.length + 1) * stride
  requireInput(
    count <= 2_000_000 && a.length + b.length <= 12000,
    'Too many lines. Compare smaller sections.'
  )
  const lengths = new Uint16Array(count)
  const equal = (x: string, y: string) =>
    mode === 'Ignore outer spaces' ? x.trim() === y.trim() : x === y
  const left = a.map((s) => (mode === 'Ignore outer spaces' ? s.trim() : s))
  const right = b.map((s) => (mode === 'Ignore outer spaces' ? s.trim() : s))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) {
      const offset = i * stride + j
      lengths[offset] =
        left[i] === right[j]
          ? 1 + lengths[offset + stride + 1]
          : Math.max(lengths[offset + stride], lengths[offset + 1])
    }
  const lines = []
  let i = 0,
    j = 0,
    removed = 0,
    added = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && equal(a[i], b[j])) {
      lines.push('  ' + a[i++])
      j++
    } else if (
      i < a.length &&
      (j === b.length || lengths[(i + 1) * stride + j] >= lengths[i * stride + j + 1])
    ) {
      lines.push('- ' + a[i++])
      removed++
    } else {
      lines.push('+ ' + b[j++])
      added++
    }
  }
  return removed || added
    ? [added + ' added · ' + removed + ' removed', '', ...lines].join('\n')
    : 'No differences'
}
