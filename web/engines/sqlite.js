import init from 'sql.js/dist/sql-wasm-browser.js'
import Papa from 'papaparse'
import { guard, tabular, asset, number, json } from './helpers'
export async function run({ file, base, text, id, mode }) {
  const SQL = await init({ locateFile: () => base + 'sql-wasm-browser.wasm' })
  const db = new SQL.Database(file ? new Uint8Array(await file.arrayBuffer()) : undefined)
  try {
    if (!file)
      db.run(
        "CREATE TABLE subjects (code TEXT PRIMARY KEY); INSERT INTO subjects VALUES ('CS'),('Data'); CREATE TABLE courses (topic TEXT REFERENCES subjects(code), title TEXT); INSERT INTO courses VALUES ('Data','SQL'),('CS','Algorithms'),('Data','Analytics'); CREATE INDEX course_topics ON courses(topic)"
      )
    db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
    let query = 'SELECT name, type FROM sqlite_schema ORDER BY name'
    const t = text.trim()
    const table = '"' + t.replaceAll('"', '""') + '"'
    const literal = "'" + t.replaceAll("'", "''") + "'"
    if (id === 'sqlite-columns') query = 'SELECT * FROM pragma_table_info(' + literal + ')'
    else if (id === 'sqlite-foreign')
      query = 'SELECT * FROM pragma_foreign_key_list(' + literal + ') ORDER BY id, seq'
    else if (id === 'sqlite-indexes')
      query =
        'SELECT l.name, l."unique", i.seqno, i.name AS column_name FROM pragma_index_list(' +
        literal +
        ') l JOIN pragma_index_info(l.name) i ORDER BY l.name, i.seqno'
    else if (id === 'sqlite-stats')
      query =
        'SELECT page_count, page_size, freelist_count, page_count * page_size AS bytes FROM pragma_page_count, pragma_page_size, pragma_freelist_count'
    else if (id === 'sqlite-integrity') {
      const n = number(t, 1, 200)
      query =
        mode === 'Foreign keys'
          ? 'SELECT * FROM pragma_foreign_key_check LIMIT ' + n
          : 'PRAGMA ' + (mode === 'Quick' ? 'quick_check' : 'integrity_check') + '(' + n + ')'
    } else if (id === 'sqlite-query' || id === 'sqlite-explain') {
      guard(
        /^(SELECT|WITH)\b/i.test(t) && !t.replace(/;$/, '').includes(';'),
        'Use one SELECT or WITH statement.'
      )
      query = (id === 'sqlite-explain' ? 'EXPLAIN ' : '') + t
    } else if (id === 'sqlite-export') query = 'SELECT * FROM ' + table + ' LIMIT 10000'
    else if (id === 'sqlite-plan') {
      guard(/^(SELECT|WITH)\b/i.test(t), 'Use a SELECT query.')
      query = 'EXPLAIN QUERY PLAN ' + t
    } else if (id === 'sqlite-schema')
      query =
        "SELECT name,type,sql FROM sqlite_schema WHERE instr(lower(name),lower('" +
        t.replaceAll("'", "''") +
        "'))>0"
    else if (t) query = 'SELECT * FROM "' + t.replaceAll('"', '""') + '" LIMIT 200'
    const stmt = db.prepare(query),
      rows = []
    let size = 0
    const exporting = id === 'sqlite-export'
    const keys = stmt.getColumnNames()
    guard(new Set(keys).size === keys.length, 'Select columns with distinct aliases.')
    while (rows.length < (exporting ? 10000 : 200) && stmt.step()) {
      const row = stmt.get(null, { useBigInt: true }).map((v) => {
        if (v instanceof Uint8Array) {
          guard(v.length <= 1000000, 'Use a smaller BLOB column.')
          v = Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('')
        }
        if (typeof v === 'bigint') v = Number.isSafeInteger(Number(v)) ? Number(v) : v.toString()
        size += String(v).length
        guard(size <= 8000000, 'Narrow the query or choose smaller rows.')
        return v
      })
      rows.push(Object.fromEntries(row.map((v, i) => [keys[i], v])))
    }
    stmt.free()
    if (exporting) {
      guard(
        rows.length && keys.join('').length * rows.length < 4000000,
        'Choose a nonempty table with fewer columns.'
      )
      const data = mode === 'CSV' ? Papa.unparse(rows, { escapeFormulae: true }) : json(rows)
      return {
        value: rows.length + ' rows exported (up to 10,000)',
        downloads: [
          asset(
            'table.' + mode.toLowerCase(),
            data,
            mode === 'CSV' ? 'text/csv' : 'application/json'
          )
        ]
      }
    }
    const value = (id === 'sqlite-stats' ? t + '\n' : '') + tabular(rows)
    const sqlite = { columns: keys, rows }
    if (['sqlite', 'sqlite-columns', 'sqlite-foreign', 'sqlite-indexes'].includes(id)) {
      const list = db.exec(
        "SELECT name FROM sqlite_schema WHERE type IN ('table','view') AND length(name)<=256 ORDER BY name LIMIT 200"
      )
      sqlite.tables = list[0]?.values.map((r) => r[0]) ?? []
    }
    if (id === 'sqlite-stats') {
      // dbstat is optional in SQLite builds. Keep the file-level report when unavailable.
      try {
        const sizes = db.exec(
          'SELECT substr(name,1,200), SUM(pgsize) AS bytes FROM dbstat GROUP BY name ORDER BY bytes DESC LIMIT 200'
        )
        sqlite.sizes = sizes[0]?.values
      } catch {}
    }
    return { value, sqlite, summary: 'Read-only copy · up to 200 rows' }
  } finally {
    db.close()
  }
}
