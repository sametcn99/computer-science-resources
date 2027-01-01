import { requireInput as check, type Operation } from './operation'
const chars = (s: string) => Array.from(new Intl.Segmenter().segment(s), (x) => x.segment)
const words = (s: string) =>
  Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(s))
    .filter((x) => x.isWordLike)
    .map((x) => x.segment)
function counts(a: string[]) {
  const m = new Map<string, number>()
  for (const v of a) m.set(v, (m.get(v) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}
const lines = (s: string) => s.split(/\r\n?|\n/)
function positive(x: string, max = 250000) {
  const n = Number(x)
  check(Number.isInteger(n) && n > 0 && n <= max, 'Enter a whole number from 1 to ' + max + '.')
  return n
}
function distance(a: string[], b: string[]) {
  check(a.length * b.length <= 4000000, 'Use shorter words or phrases.')
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 0; i < a.length; i++) {
    const row = [i + 1]
    for (let j = 0; j < b.length; j++)
      row.push(Math.min(row[j] + 1, prev[j + 1] + 1, prev[j] + Number(a[i] !== b[j])))
    prev = row
  }
  return String(prev[b.length])
}
const letters = (s: string) => [
  ...s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
]
export const run: Operation = ({ id, text, mode, other }) => {
  const list = lines(text)
  switch (id) {
    case 'char-frequency':
    case 'line-counts':
    case 'ngrams': {
      const tokens = id === 'ngrams' ? words(text) : id === 'line-counts' ? list : chars(text)
      const n = id === 'ngrams' ? positive(other, 12) : 1
      check(
        tokens.length >= n && n * text.length < 900000,
        'Check the sample length and phrase size.'
      )
      return counts(
        n === 1 ? tokens : tokens.slice(n - 1).map((_, i) => tokens.slice(i, i + n).join(' '))
      )
        .map(([v, c]) => c + '   ' + JSON.stringify(v))
        .join('\n')
    }
    case 'reading-time': {
      const n = words(text).length,
        s = Math.ceil((60 * n) / positive(other, 5000))
      return n + ' words\n' + Math.floor(s / 60) + ' min ' + (s % 60) + ' sec'
    }
    case 'sentence-list':
      return Array.from(
        new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text),
        (s) => s.segment.trim()
      ).join('\n')
    case 'word-list':
      return words(text).join('\n')
    case 'longest':
      return words(text)
        .map((w) => ({ w, n: chars(w).length }))
        .sort((a, b) => (mode === 'Longest first' ? b.n - a.n : a.n - b.n))
        .map((x) => x.n + '   ' + x.w)
        .join('\n')
    case 'text-chunks': {
      const n = positive(other),
        a = chars(text)
      return Array.from({ length: Math.ceil(a.length / n) }, (_, i) =>
        a.slice(i * n, i * n + n).join('')
      ).join('\n')
    }
    case 'text-border':
    case 'pad': {
      const lengths = list.map((s) => chars(s).length)
      const w = id === 'pad' ? positive(other, 10000) : lengths.reduce((a, b) => Math.max(a, b), 0)
      check((w + 6) * (list.length + 2) < 800000, 'Padding would create too much output.')
      const [a, b, c, d, e, f] =
        mode === 'Double' ? '╔═╗║╚╝' : mode === 'ASCII' ? '+-+|++' : '┌─┐│└┘'
      const padded = list.map((s, i) => {
        const n = Math.max(0, w - lengths[i]),
          l = mode === 'Pad left' ? n : mode === 'Center' ? Math.floor(n / 2) : 0
        return ' '.repeat(l) + s + ' '.repeat(n - l)
      })
      return id === 'pad'
        ? padded.join('\n')
        : [
            a + b.repeat(w + 2) + c,
            ...padded.map((v) => d + ' ' + v + ' ' + d),
            e + b.repeat(w + 2) + f
          ].join('\n')
    }
    case 'align': {
      const rows = list.map((s) => (mode === 'Tabs' ? s.split('\t') : s.trim().split(/\s+/))),
        width: number[] = []
      for (const row of rows)
        row.forEach((s, i) => {
          width[i] = Math.max(width[i] ?? 0, s.length)
        })
      check(
        width.reduce((a, b) => a + b + 2, 0) * rows.length < 900000,
        'The aligned table would be too wide.'
      )
      return rows
        .map((r) =>
          r
            .map((s, i) => s.padEnd(width[i]))
            .join('  ')
            .trimEnd()
        )
        .join('\n')
    }
    case 'numeronym':
      return text.replace(/\p{L}{3,}/gu, (v) => {
        const a = [...v]
        return a[0] + String(a.length - 2) + a.at(-1)
      })
    case 'initials':
      return list
        .map((s) =>
          words(s)
            .map((w) => [...w][0])
            .join('')
            .toUpperCase()
        )
        .join('\n')
    case 'diacritics':
      return text
        .normalize('NFD')
        .replace(/\p{M}+/gu, '')
        .normalize('NFC')
    case 'zalgo-clean':
      return text
        .normalize('NFD')
        .replace(/\p{M}{2,}/gu, (s) => (mode === 'Keep one' ? [...s][0] : ''))
        .normalize('NFC')
    case 'line-endings':
      return list.join(mode === 'CRLF' ? '\r\n' : mode === 'CR' ? '\r' : '\n')
    case 'line-stats': {
      check(list.length <= 20000, 'Use up to 20,000 lines.')
      const encoder = new TextEncoder()
      return [
        'Line\tGraphemes\tBytes',
        ...list.map((s, i) => [i + 1, chars(s).length, encoder.encode(s).length].join('\t'))
      ].join('\n')
    }
    case 'paragraphs':
      return text
        .trim()
        .split(/(?:\r?\n[ \t]*){2,}/)
        .map((p) =>
          lines(p)
            .map((s) => s.trim())
            .join(' ')
        )
        .join('\n\n')
    case 'line-sample':
    case 'line-range': {
      const parts = other.trim().split(/\s+/)
      check(parts.length === 2, 'Enter two positive integers.')
      const [a, b] = parts.map((v) => positive(v))
      check(
        a <= list.length && (id === 'line-sample' || (b >= a && b <= list.length)),
        'Use positions within the list.'
      )
      return list
        .filter((_, i) =>
          id === 'line-sample'
            ? i >= a - 1 && (i - a + 1) % b === 0
            : (i >= a - 1 && i < b) === (mode === 'Keep')
        )
        .join('\n')
    }
    case 'line-zip': {
      const b = lines(other)
      check(list.length === b.length, 'Lists need the same number of lines.')
      return list.map((s, i) => s + (mode === 'Alternate' ? '\n' : '\t') + b[i]).join('\n')
    }
    case 'line-move': {
      const k = Number(other)
      check(other.trim() && Number.isSafeInteger(k), 'Enter an integer.')
      const i = k % list.length
      return list.slice(i).concat(list.slice(0, i)).join('\n')
    }
    case 'prefix': {
      const flip = mode === 'Suffix'
      const all = list.map((s) => (flip ? chars(s).reverse() : chars(s)))
      const result = []
      for (let i = 0; i < all[0].length && all.every((a) => a[i] === all[0][i]); i++)
        result.push(all[0][i])
      return (flip ? result.reverse() : result).join('')
    }
    case 'cartesian': {
      const b = lines(other)
      check(
        list.length * b.length <= 20000 &&
          (text.length + 2) * b.length + (other.length + 2) * list.length < 800000,
        'Use shorter lists.'
      )
      return list.flatMap((x) => b.map((y) => x + ' ' + y)).join('\n')
    }
    case 'text-mask': {
      const n = positive(other)
      return list
        .map((v) => {
          const a = chars(v),
            m = '•'.repeat(Math.max(0, a.length - n))
          return mode === 'Show last' ? m + a.slice(-n).join('') : a.slice(0, n).join('') + m
        })
        .join('\n')
    }
    case 'tabs': {
      const n = positive(other, 16)
      check(mode !== 'Tabs to spaces' || text.length * n < 900000, 'Use fewer lines.')
      return list
        .map((v) =>
          mode === 'Spaces to tabs'
            ? v.replace(
                /^ +/,
                (s) => '\t'.repeat(Math.floor(s.length / n)) + ' '.repeat(s.length % n)
              )
            : v.replace(/^\t+/, (s) => ' '.repeat(s.length * n))
        )
        .join('\n')
    }
    case 'natural-sort': {
      const cmp = new Intl.Collator('en', { numeric: true })
      return list.sort((a, b) => cmp.compare(a, b) * (mode === 'Ascending' ? 1 : -1)).join('\n')
    }
    case 'emoji':
      return chars(text)
        .filter((v) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(v))
        .join('\n')
    case 'string-distance':
      return distance(chars(text), chars(other))
    case 'palindrome': {
      const a = letters(text)
      check(a.length, 'Enter letters or digits.')
      return a.join('') === a.reverse().join('') ? 'Palindrome' : 'Not a palindrome'
    }
    case 'anagram':
      return letters(text).sort().join('') === letters(other).sort().join('')
        ? 'Anagram'
        : 'Not an anagram'
    case 'text-histogram': {
      const a = counts(words(text.toLowerCase()))
      return a
        .slice(0, 30)
        .map(([s, n]) => '█'.repeat(Math.ceil((32 * n) / a[0][1])) + ' ' + n + ' ' + s)
        .join('\n')
    }
    case 'word-sort':
      return list
        .map((s) =>
          words(s)
            .sort((a, b) => a.localeCompare(b))
            .join(' ')
        )
        .join('\n')
    case 'text-grep': {
      const lower = mode === 'Ignore case',
        q = lower ? other.toLowerCase() : other
      return list
        .flatMap((s, i) => ((lower ? s.toLowerCase() : s).includes(q) ? [i + 1 + '   ' + s] : []))
        .join('\n')
    }
    case 'text-strip':
      return text.replace(
        mode === 'Letters'
          ? /\P{L}/gu
          : mode === 'Digits'
            ? /\P{N}/gu
            : mode === 'ASCII'
              ? /\P{ASCII}/gu
              : mode === 'Non-ASCII'
                ? /\p{ASCII}/gu
                : /[^\p{N}\p{L}]/gu,
        ''
      )
    default:
      throw Error()
  }
}
