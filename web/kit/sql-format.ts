import { format } from 'sql-formatter'
import type { Operation } from './operation'
export const run: Operation = ({ text, mode }) =>
  format(text, {
    language:
      mode === 'MySQL'
        ? 'mysql'
        : mode === 'PostgreSQL'
          ? 'postgresql'
          : mode === 'SQLite'
            ? 'sqlite'
            : 'sql',
    keywordCase: 'upper'
  })
