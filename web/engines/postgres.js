import { PGlite } from '@electric-sql/pglite'
import { guard, tabular } from './helpers'
export async function run({ text, base }) {
  const query = text.trim().replace(/;$/, '')
  guard(
    /^(SELECT|WITH)\b/i.test(query) && !query.includes(';'),
    'Use a single SELECT query on the practice data.'
  )
  const db = new PGlite({
    dataDir: 'memory://',
    fsBundle: new Blob([await (await fetch(base + 'pglite.data')).arrayBuffer()])
  })
  try {
    await db.exec(
      "CREATE TABLE scores(student text,topic text,points integer,meta jsonb); INSERT INTO scores VALUES ('Ada','Data',93,'{\"city\":\"London\"}'),('Deniz','Data',81,'{\"city\":\"Izmir\"}'),('Alex','Web',87,'{\"city\":\"Berlin\"}'),('Maya','Web',95,'{\"city\":\"Paris\"}');CREATE ROLE learner; GRANT SELECT ON scores TO learner; SET ROLE learner; SET default_transaction_read_only=on;"
    )
    const { rows } = await db.query('SELECT * FROM (' + query + ') s LIMIT 500')
    return { value: tabular(rows), summary: 'Temporary PostgreSQL database · up to 500 rows' }
  } finally {
    await db.close()
  }
}
