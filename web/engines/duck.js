import initParquet, { readParquet, writeParquet, Table } from 'parquet-wasm'
import { tableFromIPC, tableToIPC } from 'apache-arrow'
import * as duckdb from '@duckdb/duckdb-wasm'
import { guard, bytes, tabular, asset, json } from './helpers'
import Papa from 'papaparse'
export async function run({ base, files = [], id, text, mode }) {
  const worker = new Worker(base + 'duckdb-browser-mvp.worker.js')
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker)
  try {
    await db.instantiate(base + 'duckdb-mvp.wasm')
    await db.open({ allowUnsignedExtensions: false })
    const conn = await db.connect()
    await conn.query(
      "SET threads=1; SET memory_limit='128MB'; SET autoinstall_known_extensions=false; SET autoload_known_extensions=false"
    )
    if (!files.length)
      await conn.query(
        "CREATE TABLE t1 AS SELECT * FROM (VALUES(1,'Ada'),(2,'Lin')) x(id,name); CREATE TABLE t2 AS SELECT * FROM (VALUES(1,98),(2,64)) x(id,score)"
      )
    if (mode === 'Parquet' || files.some((f) => /\.parquet$/i.test(f.name)))
      await initParquet({ module_or_path: base + 'parquet_wasm_bg.wasm' })
    for (const [i, f] of files.entries()) {
      const isParquet = /\.parquet$/i.test(f.name),
        name = 't' + (i + 1)
      guard(isParquet || /\.csv$/i.test(f.name), 'Choose CSV or Parquet files.')
      const data = new Uint8Array(await f.arrayBuffer())
      if (isParquet) {
        const table = readParquet(data, { limit: 100001 })
        const input = tableFromIPC(table.intoIPCStream())
        guard(input.numRows <= 100000, 'Use a Parquet file with up to 100,000 rows.')
        await conn.insertArrowTable(input, { name })
      } else {
        await db.registerFileBuffer(name, data)
        await conn.query('CREATE TABLE ' + name + " AS SELECT * FROM read_csv_auto('" + name + "')")
      }
    }
    const q = text.trim().replace(/;$/, '')
    if (id === 'column-profile') guard(/^t[1-8]$/i.test(q), 'Enter a table such as t1.')
    else guard(/^(SELECT|WITH)\b/i.test(q) && !q.includes(';'), 'Use one SELECT or WITH query.')
    await conn.query('SET enable_external_access=false; SET lock_configuration=true')
    const sql =
      id === 'column-profile' ? 'SUMMARIZE ' + q : 'SELECT * FROM (' + q + ') q LIMIT 10000'
    const table = await conn.query(sql)
    const rows = table.toArray().map((row) => row.toJSON())
    const downloads = []
    if (id === 'query-export' && mode === 'Parquet') {
      const result = Table.fromIPCStream(tableToIPC(table, 'stream'))
      downloads.push(asset('result.parquet', writeParquet(result)))
    } else if (mode === 'JSON')
      downloads.push(asset('result.json', bytes(json(rows)), 'application/json'))
    else
      downloads.push(asset('result.csv', Papa.unparse(rows, { escapeFormulae: true }), 'text/csv'))
    return {
      value: tabular(rows.slice(0, 100)),
      summary: rows.length + ' rows · preview up to 100 · result limit 10,000',
      downloads
    }
  } finally {
    await db.terminate()
    worker.terminate()
  }
}
