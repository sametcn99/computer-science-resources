export const maxQuery = 200
export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim()
}

// Short technology names should not match inside unrelated words like "daily".
export const aliases = new Map([
  ['ai', 'artificial intelligence'],
  ['js', 'javascript'],
  ['ts', 'typescript'],
  ['go', 'golang'],
  ['ml', 'machine learning'],
  ['cs', 'computer science'],
  ['k8s', 'kubernetes'],
  ['os', 'operating systems']
])
export function wholeWord(word: string) {
  return word.length <= 2 || word === 'java' || word === 'react'
}
// Offer a correction only for a close name match. Never silently change the query.
export function suggestName(index: { compact: string; row: { name: string } }[], query: string) {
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

export const ftsSchema = `CREATE VIRTUAL TABLE IF NOT EXISTS terms USING fts5(
  title, subject, body, compact, tokenize="unicode61 tokenchars '+#'", prefix='2 3'
);`
