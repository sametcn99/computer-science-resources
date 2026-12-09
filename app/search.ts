import { prices, type Entry, type Section } from './shared'

export const maxQuery = 200
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim()
}

// Normalize each field once. Preserve programming language names such as C++ and C#.
export function createSearchIndex(rows: Entry[], sections: Section[]) {
  const labels = new Map(sections.map((s) => [s.id, s.name]))
  return rows.map((row) => {
    const name = normalize(row.name)
    return {
      row,
      name,
      compact: name.replaceAll(' ', ''),
      topic: normalize([row.topic, labels.get(row.category), row.category].join(' ')),
      body: normalize(row.description + ' ' + row.url.replace(/^https?:\/\/(www\.)?/, ''))
    }
  })
}
type Index = ReturnType<typeof createSearchIndex>

// Short technology names should not match inside unrelated words like "daily".
const aliases = new Map([
  ['ai', 'artificial intelligence'],
  ['js', 'javascript'],
  ['ts', 'typescript'],
  ['go', 'golang'],
  ['ml', 'machine learning'],
  ['cs', 'computer science'],
  ['k8s', 'kubernetes'],
  ['os', 'operating systems']
])
function wholeWord(word: string) {
  return word.length <= 2 || word === 'java' || word === 'react'
}
function wordScore(item: Index[number], word: string) {
  if (prices.some((p) => p === word)) return item.row.price === word ? 1 : 0
  const alias = aliases.get(word)
  const whole = wholeWord(word)
  function matches(field: string) {
    if (!whole && field.includes(word)) return true
    const text = ' ' + field + ' '
    return text.includes(' ' + word + ' ') || (alias && text.includes(' ' + alias + ' '))
  }
  if (matches(item.name)) return item.name.startsWith(word) ? 12 : 9
  if (matches(item.topic)) return 4
  return matches(item.body) ? 2 : 0
}

export function searchRows(index: Index, query: string) {
  const raw = query.trim().slice(0, maxQuery)
  if (!raw) return index.map((item) => item.row)
  const phrase = normalize(raw.replace(/^https?:\/\/(www\.)?/i, ''))
  if (!phrase) return []
  const words = [...new Set(phrase.split(' '))]
  const compact = phrase.replaceAll(' ', '')
  const allowPrefix = !wholeWord(phrase) && !prices.some((p) => p === phrase)
  const matches = []
  for (const item of index) {
    const { row, name, compact: key } = item
    let score = 0
    for (const word of words) {
      const weight = wordScore(item, word)
      if (!weight) {
        score = 0
        break
      }
      score += weight
    }
    if (row.url === raw) score += 2000
    else if (key === compact) score += 1000
    else if (allowPrefix && key.startsWith(compact)) score += 200
    else if (score && name.includes(phrase)) score += 100
    if (score) matches.push({ row, score })
  }
  return matches.sort((a, b) => b.score - a.score).map((item) => item.row)
}

// Offer a correction only for a close name match. Never silently change the query.
export function suggestName(index: Index, query: string) {
  const value = normalize(query).replaceAll(' ', '')
  if (value.length < 4 || value.length > 64) return
  return index.find(({ compact }) => {
    if (Math.abs(compact.length - value.length) > 1) return false
    let i = 0
    while (i < value.length && value[i] === compact[i]) i++
    if (value.length !== compact.length)
      return value.length > compact.length
        ? value.slice(i + 1) === compact.slice(i)
        : compact.slice(i + 1) === value.slice(i)
    return (
      value.slice(i + 1) === compact.slice(i + 1) ||
      (value[i] === compact[i + 1] &&
        value[i + 1] === compact[i] &&
        value.slice(i + 2) === compact.slice(i + 2))
    )
  })?.row.name
}
