import type { Database as SQLite } from 'bun:sqlite'
import { aliases, normalize, wholeWord } from '../search'
import { pageSize } from '../shared'

// Use Bun's native driver without bundling a native module in Next's server chunks.
export function database(path?: string, readOnly = false): SQLite {
  const { Database } = process.getBuiltinModule('bun:sqlite') as typeof import('bun:sqlite')
  return new Database(path ?? ':memory:', readOnly ? { readonly: true } : { create: true })
}

export const schema = `CREATE VIRTUAL TABLE IF NOT EXISTS terms USING fts5(
  title, subject, body, compact, tokenize="unicode61 tokenchars '+#'", prefix='2 3'
);`

// Quote every token. User input never becomes an FTS operator or column name.
export function expression(query: string, resources = false) {
  const phrase = normalize(query.replace(/^https?:\/\/(www\.)?/i, ''))
  if (!phrase) return '""'
  const tokens = [...new Set(phrase.split(' '))]
  const words = tokens.map((word) => {
    const prefix = resources ? !wholeWord(word) : word.length > 1
    const literal = '"' + word + '"' + (prefix ? '*' : '')
    const alias = aliases.get(word)
    return alias ? '(' + literal + ' OR "' + alias + '")' : literal
  })
  const body = '{title subject body}:(' + words.join(' AND ') + ')'
  return resources
    ? body + ' OR compact:"' + phrase.replaceAll(' ', '') + '"' + (wholeWord(phrase) ? '' : '*')
    : body
}

export function json(data: unknown) {
  return Response.json(data, {
    headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'private, no-cache' }
  })
}
export function invalid(status = 400) {
  return new Response(null, { status })
}

// A private view selects public row numbers locally. Never upload a saved or read list.
export function selected<T>(db: SQLite, value: string) {
  const ids = value.split(',').map(Number)
  if (ids.length > pageSize || ids.some((id) => !Number.isSafeInteger(id) || id < 1))
    return invalid()
  const rows = db
    .query<{ payload: string }, [string]>(
      'SELECT payload FROM json_each(?) k JOIN items i ON i.id=k.value ORDER BY k.key'
    )
    .all(JSON.stringify(ids))
    .map(({ payload }) => JSON.parse(payload) as T)
  return json({ rows })
}
