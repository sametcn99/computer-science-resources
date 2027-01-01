import { useState } from 'react'
import { field, muted } from '../../start/ui'
import { Pick, Row } from './controls'
import type { Editor } from './session'

type Cell = string | number | null
type RecordRow = Record<string, Cell>
export type SqliteData = {
  columns: string[]
  rows: RecordRow[]
  tables?: string[]
  sizes?: [string, number][]
}
// Tabular text loses column boundaries when SQL values contain tabs or line breaks.
export function sqliteTable({ columns, rows }: SqliteData) {
  if (!rows.length) return []
  return [
    columns,
    ...rows.map((row) => columns.map((c) => (row[c] === null ? 'NULL' : String(row[c]))))
  ]
}

export function orderedGroups(rows: RecordRow[], key: string, sequence: string) {
  const grouped = new Map<string, RecordRow[]>()
  for (const row of rows) {
    const k = String(row[key])
    const list = grouped.get(k) ?? []
    list.push(row)
    grouped.set(k, list)
  }
  return [...grouped].map(([name, entries]) => ({
    name,
    entries: entries.sort((a, b) => Number(a[sequence]) - Number(b[sequence]))
  }))
}

function Relations({ table, rows }: { table: string; rows: RecordRow[] }) {
  if (!rows.length) return <p className={muted}>No foreign keys returned. Check the table name.</p>
  return (
    <section aria-label="Foreign key relationships" className="grid gap-2 max-h-64 overflow-y-auto">
      {orderedGroups(rows, 'id', 'seq').map(({ name, entries }) => (
        <div key={name} className="grid gap-1 p-3 rounded-lg bg-(--slate-3) text-xs wrap-anywhere">
          <p className={muted}>
            Foreign key {name} · {entries.length} {entries.length === 1 ? 'field' : 'fields'}
          </p>
          <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 gap-y-1 items-center">
            <strong>{table}</strong>
            <span aria-hidden="true">→</span>
            <strong>{entries[0].table}</strong>
            {entries.map((r) => (
              <div className="contents" key={String(r.seq)}>
                <code className="p-1 bg-(--mint-3) rounded">
                  {Number(r.seq) + 1}. {r.from}
                </code>
                <span className="sr-only">references</span>
                <span className="text-(--mint-11)" aria-hidden="true">
                  ⟶
                </span>
                <code className="p-1 bg-(--violet-3) rounded">
                  {r.to ?? 'Primary key ' + (Number(r.seq) + 1)}
                </code>
              </div>
            ))}
          </div>
          <p className={muted}>
            On update · {entries[0].on_update} · On delete · {entries[0].on_delete}
          </p>
        </div>
      ))}
    </section>
  )
}

export function queryDepth(row: RecordRow, rows: RecordRow[]) {
  const seen = new Set<Cell>()
  let next = row.parent
  while (next !== 0 && next !== null && !seen.has(next)) {
    const x = rows.find((r) => r.id === next)
    if (!x) break
    seen.add(next)
    next = x.parent
  }
  return seen.size
}
function Plan({ rows }: { rows: RecordRow[] }) {
  const [scans, only] = useState(false)
  const count = rows.filter((row) => /\bSCAN\b/i.test(String(row.detail))).length
  return (
    <div className="grid gap-2">
      <label className={muted}>
        <input type="checkbox" checked={scans} onChange={(ev) => only(ev.target.checked)} /> Only
        scans ({count})
      </label>
      <ol className="font-mono text-xs wrap-anywhere grid gap-2 max-h-60 overflow-auto">
        {rows.map((r) => {
          const scan = /\bSCAN\b/i.test(String(r.detail))
          if (!scan && scans) return null
          const d = queryDepth(r, rows)
          return (
            <li
              key={String(r.id)}
              style={{ paddingLeft: Math.min(8, d) * 14 }}
              className={scan ? 'text-(--amber-11)' : 'text-(--mint-11)'}
            >
              {d ? '↳ ' : ''}
              {r.id} · {r.detail}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
function Instructions({ rows }: { rows: RecordRow[] }) {
  const [at, jump] = useState(0)
  const current = rows[at]
  if (!current) return null
  const target = rows.findIndex((r) => r.addr === current.p2)
  return (
    <div className="grid gap-2 min-w-0">
      <label className={muted}>
        Instruction
        <select className={field} value={at} onChange={(ev) => jump(+ev.target.value)}>
          {rows.map((r, i) => (
            <option key={String(r.addr)} value={i}>
              {r.addr} · {r.opcode}
            </option>
          ))}
        </select>
      </label>
      <Row>
        <code className="wrap-anywhere">
          {current.opcode} · P1 {current.p1} · P2 {current.p2} · P3 {current.p3}
        </code>
        {target >= 0 && target !== at && (
          <Pick onClick={() => jump(target)}>Inspect address {current.p2}</Pick>
        )}
      </Row>
      <p className={muted}>P2 can be a destination or an operand, depending on the instruction.</p>
    </div>
  )
}
export function SqliteReport({ e, data }: { e: Editor; data: SqliteData }) {
  const { id, text } = e
  const { tables, rows, sizes } = data
  if (id === 'sqlite-plan') return <Plan rows={rows} />
  if (id === 'sqlite-explain') return <Instructions rows={rows} />
  return (
    <>
      {!!tables?.length && (
        <label className={muted}>
          Table or view · choose a name and run again
          <select
            className={field}
            value={tables.includes(text) ? text : ''}
            onChange={(ev) => e.edit({ text: ev.target.value })}
          >
            <option value="">{id === 'sqlite' ? 'List tables and views' : 'Choose a table'}</option>
            {tables.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      )}
      {id === 'sqlite-foreign' && <Relations rows={rows} table={text.trim()} />}
      {id === 'sqlite-schema' && (
        <div className="grid gap-1 max-h-60 overflow-auto">
          {rows.map((r, i) => (
            <details className="text-xs" key={String(i)}>
              <summary className="cursor-pointer wrap-anywhere">
                {r.type} · {r.name}
              </summary>
              <pre className="whitespace-pre-wrap wrap-anywhere">
                {r.sql ?? 'No explicit definition'}
              </pre>
            </details>
          ))}
        </div>
      )}
      {id === 'sqlite-indexes' && (
        <div className="grid gap-1 max-h-60 overflow-auto">
          {orderedGroups(rows, 'name', 'seqno').map(({ name, entries }) => (
            <details key={name}>
              <summary className="cursor-pointer wrap-anywhere">
                {name} · {entries[0].unique ? 'Unique' : 'Non-unique'} · {entries.length} fields
              </summary>
              <ol>
                {entries.map((x) => (
                  <li key={String(x.seqno)} className="text-sm wrap-anywhere">
                    {Number(x.seqno) + 1} · {x.column_name ?? 'Expression'}
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      )}
      {id === 'sqlite-columns' && (
        <ul className="grid gap-1 max-h-52 overflow-auto text-xs">
          {rows.map((r) => (
            <li key={String(r.cid)} className="wrap-anywhere">
              <strong>{r.name}</strong> · {r.type || 'No declared type'} ·{' '}
              {r.notnull ? 'NOT NULL' : 'No NOT NULL declaration'} ·{' '}
              {r.dflt_value === null ? 'No default' : 'Default ' + r.dflt_value}
              {r.pk ? ' · Key ' + r.pk : ''}
            </li>
          ))}
        </ul>
      )}
      {id === 'sqlite-integrity' && (
        <p className={muted}>
          {e.mode} ·{' '}
          {e.mode === 'Foreign keys'
            ? rows.length + ' reported violations'
            : rows.length === 1 && Object.values(rows[0])[0] === 'ok'
              ? 'Check passed'
              : rows.length + ' diagnostic rows'}{' '}
          · Limit {text}
        </p>
      )}
      {id === 'sqlite-stats' && rows[0] && (
        <div className="grid gap-1 text-xs min-w-0">
          <strong>
            {Number(rows[0].bytes).toLocaleString('en-US')} bytes · {rows[0].page_count} pages
          </strong>
          <p>{Number(rows[0].freelist_count) * Number(rows[0].page_size)} bytes in free pages</p>
          {sizes?.length ? (
            <div className="max-h-56 overflow-auto">
              {sizes.map(([name, n], i) => (
                <div key={String(i)} className="grid gap-1 wrap-anywhere">
                  {name} · {n} bytes{' '}
                  <meter className="w-full" aria-label={name} min={0} max={sizes[0][1]} value={n} />
                </div>
              ))}
            </div>
          ) : (
            <p className={muted}>Object sizes require dbstat support in the selected engine.</p>
          )}
        </div>
      )}
    </>
  )
}
