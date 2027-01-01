import { dispatch, requireInput as check } from './operation'
function segments(text: string) {
  return Array.from(new Intl.Segmenter().segment(text), (v) => v.segment)
}
function words(text: string) {
  return text.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
}
function lines(text: string) {
  return text.split(/\r\n?|\n/)
}
function counts(values: string[]) {
  const map = new Map<string, number>()
  for (const s of values) map.set(s, (map.get(s) ?? 0) + 1)
  return [...map]
}
function length(s: string) {
  const n = Number(s)
  check(Number.isInteger(n) && n > 0 && n <= 250000, 'Enter a whole number from 1 to 250,000.')
  return n
}
function cap(n: number) {
  check(n <= 1000000, 'The result would exceed one million characters.')
}
export const run = dispatch({
  case: ({ text, mode, options }) => {
    const locale = options?.locale === 'Turkish' ? 'tr' : 'en'
    const capitalize = (s: string) => s.replace(/^./u, (v) => v.toLocaleUpperCase(locale))
    const tokens = words(
      text
        .replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2')
        .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
        .toLocaleLowerCase(locale)
    )
    switch (mode) {
      case 'camelCase':
        return tokens.map((v, i) => (i ? capitalize(v) : v)).join('')
      case 'PascalCase':
        return tokens.map(capitalize).join('')
      case 'snake_case':
        return tokens.join('_')
      case 'kebab-case':
        return tokens.join('-')
      case 'CONSTANT_CASE':
        return tokens.join('_').toLocaleUpperCase(locale)
      case 'Title Case':
        return tokens.map(capitalize).join(' ')
      case 'dot.case':
        return tokens.join('.')
      case 'Sentence case':
        return capitalize(text.toLocaleLowerCase(locale))
      case 'UPPERCASE':
        return text.toLocaleUpperCase(locale)
      default:
        return text.toLocaleLowerCase(locale)
    }
  },
  slug: ({ text, mode }) =>
    words(
      (mode === 'ASCII'
        ? text
            .normalize('NFKD')
            .replace(/\p{M}/gu, '')
            .replace(/\P{ASCII}/gu, ' ')
        : text
      ).toLowerCase()
    ).join('-'),
  count: ({ text }) =>
    [
      'Words          ' +
        Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)).filter(
          (x) => x.isWordLike
        ).length,
      'Graphemes      ' + segments(text).length,
      'Code points    ' + [...text].length,
      'UTF-16 units   ' + text.length,
      'UTF-8 bytes    ' + new TextEncoder().encode(text).length,
      'Lines          ' + (text ? lines(text).length : 0)
    ].join('\n'),
  frequency: ({ text, mode }) =>
    counts(words(mode === 'Ignore case' ? text.toLowerCase() : text))
      .sort((a, b) => b[1] - a[1])
      .map(([s, n]) => n + '  ' + s)
      .join('\n'),
  sort: ({ text, mode }) => {
    const compare = new Intl.Collator('en', { numeric: mode === 'Natural' }).compare
    return lines(text)
      .sort((a, b) =>
        mode === 'Length' ? a.length - b.length : compare(a, b) * (mode === 'Descending' ? -1 : 1)
      )
      .join('\n')
  },
  dedupe: ({ text, mode }) =>
    counts(lines(text))
      .filter(([, n]) =>
        mode === 'Repeated only' ? n > 1 : mode === 'Occurring once' ? n === 1 : true
      )
      .map(([s]) => s)
      .join('\n'),
  whitespace: ({ text, mode }) => {
    if (mode === 'Normalize all') return text.trim().replace(/\s+/g, ' ')
    if (mode === 'Remove empty lines')
      return lines(text)
        .filter((s) => s.trim())
        .join('\n')
    return lines(text)
      .map((s) => (mode === 'Trim lines' ? s.trim() : s.replace(/[ \t]+/g, ' ')))
      .join('\n')
  },
  reverse: ({ text, mode }) =>
    mode === 'Lines'
      ? lines(text).reverse().join('\n')
      : mode === 'Words'
        ? text.trim().split(/\s+/).reverse().join(' ')
        : segments(text).reverse().join(''),
  'number-lines': ({ text, mode }) =>
    lines(text)
      .map((s, i) => (mode === 'Add numbers' ? i + 1 + '. ' + s : s.replace(/^\s*\d+[.):]\s*/, '')))
      .join('\n'),
  'wrap-lines': ({ text, other }) => {
    check(other.includes('{}'), 'Place {} where the text belongs.')
    const rows = lines(text)
    cap(rows.length * (other.length + 1) + text.length)
    return rows.map((s) => other.replace('{}', () => s)).join('\n')
  },
  replace: ({ text, other }) => {
    const [needle, ...rest] = lines(other),
      value = rest.join('\n')
    check(needle, 'Enter a search term.')
    const parts = text.split(needle)
    cap(text.length + (parts.length - 1) * (value.length - needle.length))
    return parts.join(value)
  },
  split: ({ text, other, mode }) => {
    check(other, 'Enter a separator.')
    if (mode === 'Split to lines') return text.split(other).join('\n')
    const rows = lines(text)
    cap(rows.length * other.length + text.length)
    return rows.join(other)
  },
  'filter-lines': ({ text, mode, other }) =>
    lines(text)
      .filter((s) => s.includes(other) === (mode === 'Include'))
      .join('\n'),
  sets: ({ text, other, mode }) => {
    const a = new Set(lines(text)),
      b = new Set(lines(other))
    return [...new Set([...a, ...b])]
      .filter(
        (s) =>
          mode === 'Union' ||
          (mode === 'Intersection'
            ? a.has(s) && b.has(s)
            : mode === 'First only'
              ? !b.has(s)
              : mode === 'Second only'
                ? !a.has(s)
                : a.has(s) !== b.has(s))
      )
      .join('\n')
  },
  shuffle: ({ text, mode }) => {
    const list = lines(text)
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    return mode === 'Shuffle' ? list.join('\n') : list[0]
  },
  indent: ({ text, mode }) =>
    lines(text)
      .map((s) => {
        if (mode === 'Outdent 2') return s.replace(/^ {1,2}/, '')
        if (mode === 'Tabs to spaces') return s.replaceAll('\t', '    ')
        if (mode === 'Spaces to tabs')
          return s.replace(/^(?: {4})+/, (v) => '\t'.repeat(v.length / 4))
        return (mode === 'Indent 2' ? '  ' : '    ') + s
      })
      .join('\n'),
  truncate: ({ text, other }) => {
    const n = length(other),
      parts = segments(text)
    return parts.length > n ? parts.slice(0, n - 1).join('') + '…' : text
  },
  wrap: ({ text, other }) => {
    const n = length(other),
      out: string[] = []
    let line = ''
    for (const word of text.trim().split(/\s+/)) {
      if (line && line.length + word.length + 1 > n) {
        out.push(line)
        line = ''
      }
      line += (line ? ' ' : '') + word
    }
    return [...out, line].join('\n')
  },
  repeat: ({ text, other, mode }) => {
    const n = length(other)
    cap((text.length + 1) * n)
    return Array(n)
      .fill(text)
      .join(mode === 'Lines' ? '\n' : mode === 'Spaces' ? ' ' : '')
  },
  normalize: ({ text, mode }) => text.normalize(mode),
  invisible: ({ text }) =>
    text.replace(/[\s\p{Cf}]/gu, (s) =>
      s === ' '
        ? '·'
        : s === '\n'
          ? '↵\n'
          : s === '\t'
            ? '⇥'
            : '[U+' + s.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0') + ']'
    ),
  extract: ({ text, mode }) => {
    const pattern =
      mode === 'URLs'
        ? /https?:\/\/[^\s<>"']+/gi
        : mode === 'Numbers'
          ? /[+-]?\d+(?:\.\d+)?/g
          : mode === 'HEX colors'
            ? /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b/gi
            : /[\w.+-]{1,64}@[\w.-]{1,255}\.[a-z]{2,63}\b/gi
    return (text.match(pattern) ?? []).join('\n')
  }
})
