import { type Operation, requireInput as check } from './operation'
import { parse } from './records'
const rows = (s: string) => s.split(/\r?\n/)
const words = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) ?? []
function counts(values: string[]) {
  const map = new Map<string, number>()
  for (const s of values) map.set(s, (map.get(s) ?? 0) + 1)
  return (
    [...map]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => JSON.stringify(k) + '  ' + v)
      .join('\n') || 'No tokens.'
  )
}
function n(s: string, max = 10000) {
  const v = Number(s)
  check(Number.isInteger(v) && v > 0 && v <= max, 'Enter an integer from 1 to ' + max + '.')
  return v
}
export const run: Operation = ({ id, text, other, mode }) => {
  const lines = rows(text),
    [first, ...rest] = rows(other)
  const list = (values: string[]) => [...new Set(values)].join('\n') || 'No matches.'
  switch (id) {
    case 'text-occurrences': {
      check(other, 'Enter nonempty search text.')
      const fold = (s: string) => (mode === 'Exact' ? s : s.toLowerCase())
      const s = fold(text),
        q = fold(other)
      let i = 0,
        total = 0
      while (i < s.length) {
        const found = s.indexOf(q, i)
        if (found < 0) break
        total++
        i = found + 1
      }
      return String(total)
    }
    case 'text-consecutive':
      return lines.filter((s, i) => i === 0 || lines[i - 1] !== s).join('\n')
    case 'text-unique-words':
      return list(words(mode === 'Exact' ? text : text.toLowerCase()))
    case 'text-word-lengths':
      return counts(words(text).map((s) => String([...s].length)))
    case 'text-bigrams': {
      const size = n(other, 32),
        a = [...text]
      check(a.length * size <= 1500000, 'Use fewer characters.')
      return counts(
        Array.from({ length: Math.max(0, a.length - size + 1) }, (_, i) =>
          a.slice(i, i + size).join('')
        )
      )
    }
    case 'word-overlap': {
      const a = new Set(words(text.toLowerCase())),
        b = new Set(words(other.toLowerCase()))
      const shared = [...a].filter((x) => b.has(x)),
        total = a.size + b.size - shared.length
      return 'Jaccard  ' + (total ? shared.length / total : 1).toFixed(5) + '\n' + shared.join('\n')
    }
    case 'text-reverse-words':
      return lines.map((line) => line.trim().split(/\s+/).reverse().join(' ')).join('\n')
    case 'text-alternating': {
      let i = 0
      return text.replace(/\p{L}/gu, (c) => (i++ % 2 ? c.toLowerCase() : c.toUpperCase()))
    }
    case 'text-swapcase':
      return [...text]
        .map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()))
        .join('')
    case 'text-quotes':
      return text
        .replace(/[‘’‚]/g, "'")
        .replace(/[“”„]/g, '"')
        .replace(/[–—]/g, '-')
        .replaceAll('…', '...')
    case 'text-marks':
      return text
        .replaceAll(' ', '·')
        .replaceAll('\t', '⇥')
        .replaceAll('\u00a0', '⍽')
        .replaceAll('\r', '␍')
        .replaceAll('\n', '↵\n')
    case 'text-untag':
      return list(text.match(/(?<![\p{L}\p{N}_])[#@][\p{L}\p{N}_]+/gu) ?? [])
    case 'text-acronyms':
      return list(words(text).filter((s) => /^\p{Lu}{2,}\p{N}*$/u.test(s)))
    case 'text-delimit': {
      check(lines.length * other.length < 900000, 'Use a shorter separator.')
      return lines.filter(Boolean).join(other)
    }
    case 'text-columns': {
      const indices = other
        .trim()
        .split(/[,\s]+/)
        .map((v) => n(v) - 1)
      check(
        new Set(indices).size === indices.length && indices.length <= 50,
        'Choose up to 50 distinct fields.'
      )
      return lines
        .filter((s) => s.trim())
        .map((line) => {
          const a = line.trim().split(/\s+/)
          check(
            indices.every((i) => i < a.length),
            'A row is missing a field.'
          )
          return indices.map((i) => a[i]).join('\t')
        })
        .join('\n')
    }
    case 'text-insert': {
      const size = n(first),
        sep = rest.join('\n')
      check((sep.length * lines.length) / size < 850000, 'Use a shorter separator.')
      return lines.flatMap((s, i) => (i && i % size === 0 ? [sep, s] : [s])).join('\n')
    }
    case 'text-interleave': {
      const b = rows(other)
      return Array.from({ length: Math.max(b.length, lines.length) }, (_, i) =>
        [lines[i], b[i]].filter((x) => x !== undefined).join('\n')
      ).join('\n')
    }
    case 'text-regex-replace': {
      const replacement = rest.join('\n')
      check(
        first &&
          first.length < 1500 &&
          text.length * replacement.length < 2000000 &&
          !/\$['\x60]/.test(replacement),
        'Use a short pattern and replacement without whole-prefix or suffix substitutions.'
      )
      return text.replace(
        new RegExp(first, mode === 'Global' ? 'g' : mode === 'Multiline' ? 'gm' : 'gi'),
        replacement
      )
    }
    case 'text-regex-split':
    case 'text-mask-regex': {
      check(other && other.length < 1500, 'Use a short pattern.')
      const re = new RegExp(other, 'gu')
      return id === 'text-regex-split'
        ? text.split(re, 10000).filter(Boolean).join('\n')
        : text.replace(re, '[redacted]')
    }
    case 'md-fences': {
      const out = []
      let fence = '',
        block = []
      for (const line of lines) {
        if (!fence) {
          const match = /^ {0,3}(\x60{3,}|~{3,})/.exec(line)
          if (match) fence = match[1]
        } else if (line.trim().startsWith(fence) && [...line.trim()].every((c) => c === fence[0])) {
          out.push(block.join('\n'))
          block = []
          fence = ''
        } else block.push(line)
      }
      check(!fence && out.length, 'Use complete backtick or tilde fences.')
      return out.join('\n\n')
    }
    case 'md-frontmatter': {
      const end = lines.indexOf('---', 1)
      check(lines[0] === '---' && end > 0, 'Enclose the initial YAML block in --- lines.')
      return (mode === 'Body' ? lines.slice(end + 1) : lines.slice(1, end)).join('\n')
    }
    case 'text-lines-json': {
      const sep = mode === 'Colon' ? ':' : mode === 'Equals' ? '=' : '\t'
      const fields = lines.filter(Boolean).map((line) => {
        const i = line.indexOf(sep)
        check(i > 0, 'Check field separators.')
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()]
      })
      const obj = Object.fromEntries(fields)
      check(Object.keys(obj).length === fields.length, 'Remove duplicate keys.')
      return JSON.stringify(obj, null, 2)
    }
    case 'text-list-md':
      return lines
        .map(
          (s, i) =>
            (mode === 'Bullet'
              ? '- '
              : mode === 'Tasks'
                ? '- [ ] '
                : mode === 'Quote'
                  ? '> '
                  : i + 1 + '. ') + s
        )
        .join('\n')
    case 'text-mirror': {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' }),
        brackets = '()[]{}<>'
      return lines
        .map((line) =>
          Array.from(seg.segment(line), ({ segment }) => {
            const i = brackets.indexOf(segment)
            return i < 0 ? segment : brackets[i ^ 1]
          })
            .reverse()
            .join('')
        )
        .join('\n')
    }
    case 'text-charmap': {
      const from = [...first],
        to = [...(rest[0] ?? '')]
      check(
        from.length && from.length === to.length && new Set(from).size === from.length,
        'Use two alphabets of equal length with unique source characters.'
      )
      const map = new Map(from.map((c, i) => [c, to[i]]))
      return Array.from(text, (c) => map.get(c) ?? c).join('')
    }
    case 'text-slice': {
      const pair = other.trim().split(/\s+/).map(Number)
      check(pair.length === 2 && pair.every(Number.isInteger), 'Use two integer indices.')
      return [...text].slice(...pair).join('')
    }
    case 'text-permute': {
      const a = text.trim().split(/\s+/)
      check(a.length <= 7 && text.length <= 150, 'Use 1–7 short words.')
      const out = new Set<string>()
      function visit(prefix: string[], remaining: string[]) {
        if (!remaining.length) out.add(prefix.join(' '))
        else
          for (const [i, v] of remaining.entries()) visit([...prefix, v], remaining.toSpliced(i, 1))
      }
      visit([], a)
      return [...out].join('\n')
    }
    case 'text-trim-indent': {
      const width = lines.reduce(
        (min, s) => (s.trim() ? Math.min(min, s.length - s.trimStart().length) : min),
        Infinity
      )
      return lines.map((s) => s.slice(width)).join('\n')
    }
    default: {
      const target = JSON.stringify(parse(rest.join('\n')))
      return (
        lines
          .filter(Boolean)
          .filter((line) => {
            const row = parse(line)
            check(
              row && typeof row === 'object' && !Array.isArray(row),
              'Supply one JSON object per line.'
            )
            return Object.hasOwn(row, first) && JSON.stringify(row[first]) === target
          })
          .join('\n') || 'No matches.'
      )
    }
  }
}
