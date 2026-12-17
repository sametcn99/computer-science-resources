export const maxQuery = 200

// OpenAPI maxLength counts code points. Stop at the limit even on a very large paste.
export function limitQuery(value: string) {
  if (value.length <= maxQuery) return value
  let end = 0
  let count = 0
  for (const point of value) {
    if (count++ === maxQuery) break
    end += point.length
  }
  return value.slice(0, end)
}

export const queryHint = `Trim leading and trailing whitespace before validation. Search accepts up to ${maxQuery} Unicode code points after trimming.`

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

const technologies = [
  'PostgreSQL',
  'MySQL',
  'SQLite',
  'JavaScript',
  'TypeScript',
  'Kubernetes',
  'Docker',
  'Python',
  'React',
  'Angular',
  'Terraform',
  'Redis',
  'MongoDB',
  'GraphQL',
  'Golang',
  'Rust',
  'Linux',
  'Django',
  'Next.js',
  'Tailwind',
  'Spring Boot',
  'practice',
  'beginner',
  'intermediate',
  'advanced',
  'algorithm',
  'programming',
  'tutorial',
  'database',
  'exercises',
  'interview',
  'challenges',
  'development',
  'security',
  'machine learning',
  'project',
  'documentation',
  'browser',
  'frontend',
  'backend'
].map((name) => ({ compact: normalize(name).replaceAll(' ', ''), row: { name } }))
export function suggestTechnology(query: string) {
  const value = normalize(query).replaceAll(' ', '')
  if (technologies.some((item) => item.compact === value)) return
  return suggestName(technologies, query)
}
