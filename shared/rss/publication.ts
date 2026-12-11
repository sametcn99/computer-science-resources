import type { Database } from 'bun:sqlite'
import { runtime } from '../runtime/database'
import type { Post } from './posts'

export type Publication = {
  version: string
  previous?: string
  updated: string
  count: number
  initial: Post[]
}
export function current(db: Database | undefined = runtime()): Publication {
  const row = db
    ?.query<{ manifest: string }, []>(
      'SELECT manifest FROM publications ORDER BY slot DESC LIMIT 1'
    )
    .get()
  return row ? JSON.parse(row.manifest) : { version: 'empty', updated: '', count: 0, initial: [] }
}
