import init from 'sql.js/dist/sql-wasm-browser.js'
import { guard, tabular } from './helpers'
export async function run({ file, base, text, id }) {
  const SQL = await init({ locateFile: () => base + 'sql-wasm-browser.wasm' })
  const db = new SQL.Database(file ? new Uint8Array(await file.arrayBuffer()) : undefined)
  try {
    if (!file)
      db.run(
        "CREATE TABLE courses (topic TEXT, title TEXT); INSERT INTO courses VALUES ('Data','SQL'),('CS','Algorithms'),('Data','Analytics'); CREATE INDEX course_topics ON courses(topic)"
      )
    db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON')
    let query = 'SELECT name, type FROM sqlite_schema ORDER BY name'
    const t = text.trim()
    if (id === 'sqlite-plan') {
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
    while (stmt.step() && rows.length < 200) rows.push(stmt.getAsObject())
    stmt.free()
    return { value: tabular(rows), summary: 'Read-only copy · first 200 rows' }
  } finally {
    db.close()
  }
}
