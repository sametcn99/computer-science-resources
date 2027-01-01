import { useMemo, useState } from 'react'
import Papa from 'papaparse'
import { field, chip, muted } from '../../start/ui'
import { type Editor, saveBlob } from './session'
import { Grid, Pick, Row } from './controls'
import { config } from '../config'
import { jsonScan } from './inspect'
import { Reports } from './reports'
import { type SqliteData, sqliteTable } from './sqlite'
import { extension } from './export'
import { Variants, ZipButton } from './variants'

export function resultRows(value: string): string[][] {
  if (value.length > 300000) return []
  if (/^\s*[[{]/.test(value))
    try {
      const { nodes, error, dupes, max } = jsonScan(value)
      if (error) return []
      const raw = (n: (typeof nodes)[number]) =>
        value.slice(n.valueStart, Math.min(n.end, n.valueStart + 500))
      const rows = nodes.filter((n) => n.depth === 1).slice(0, 500)
      if (!rows.length) return []
      if (dupes || nodes.length >= 2500 || Number(max) > 64)
        return [
          ['Pointer', 'Type', 'Original value'],
          ...nodes.slice(1, 501).map((n) => [n.path, n.kind, raw(n)])
        ]
      if (nodes[0].kind === 'array' && rows.every((n) => n.kind === 'object')) {
        const fields = nodes.filter((n) => n.depth === 2)
        const keys = [...new Set(fields.map((n) => n.label))].slice(0, 32)
        const entries = new Map(fields.map((n) => [n.path, raw(n)]))
        if (keys.length)
          return [
            keys,
            ...rows.map((r) =>
              keys.map(
                (k) =>
                  entries.get(r.path + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1')) ?? '—'
              )
            )
          ]
      }
      return [
        [nodes[0].kind === 'array' ? 'Index' : 'Key', 'Value'],
        ...rows.map((n) => [n.label, raw(n)])
      ]
    } catch {
      return []
    }
  if (value.includes('\n') && /[\t,;|]/.test(value.split('\n', 1)[0])) {
    const p = Papa.parse<string[]>(value, { preview: 501, skipEmptyLines: true })
    if (
      !p.errors.length &&
      p.data[0]?.length > 1 &&
      p.data.every((r) => r.length === p.data[0].length)
    )
      return p.data
  }
  return []
}
export function Results({
  e,
  value,
  table,
  downloads = []
}: {
  e: Editor
  value: string
  table?: SqliteData
  downloads?: { name: string; blob: Blob }[]
}) {
  const [filter, search] = useState(''),
    [picked, pick] = useState<number[]>([])
  const rows = useMemo(() => (table ? sqliteTable(table) : resultRows(value)), [table, value])
  const lines = value.split('\n')
  const hits = filter ? lines.filter((s) => s.toLowerCase().includes(filter.toLowerCase())) : []
  const bytes = new TextEncoder().encode(value).length
  const { id } = e
  const lab = !!config[id].engine
  const ext = extension(id, e.mode, value, !!rows.length)
  return (
    <div className="min-w-0 grid grid-cols-1 [&>*]:min-w-0 gap-2">
      <p className={muted}>
        {bytes.toLocaleString('en-US')} bytes · {lines.length} line{lines.length === 1 ? '' : 's'}
        {lab && downloads.length ? ' in preview' : ''}
      </p>
      <Reports e={e} value={value} />
      {rows.length > 0 && (
        <details open={table && ['sqlite', 'sqlite-query'].includes(id) ? true : undefined}>
          <summary className={muted + ' cursor-pointer mb-2'}>
            {table ? 'Table · up to 200 rows' : 'Table · up to 500 rows'}
          </summary>
          <Grid rows={rows} />
        </details>
      )}
      {id === 'regex' && (
        <div className="max-h-52 overflow-auto grid gap-2">
          {lines.slice(0, 50).map((s) => {
            const m = s.match(/^Index (\d+) {2}(\[.*\])$/)
            if (!m) return null
            const groups: (string | null)[] = JSON.parse(m[2])
            return (
              <Row key={s}>
                <span className={muted}>{m[1]}</span>
                {groups.map((g, i) => (
                  <span
                    className={
                      i
                        ? 'bg-(--violet-3) text-(--violet-11) p-1'
                        : 'bg-(--mint-3) text-(--mint-11) p-1'
                    }
                    key={String(i) + ':' + g}
                  >
                    {i ? '$' + i + ' · ' : ''}
                    {g === null ? 'Unmatched' : g || 'Empty'}
                  </span>
                ))}
              </Row>
            )
          })}
        </div>
      )}
      <details>
        <summary className={muted + ' cursor-pointer'}>
          Find & export{lab ? ' preview' : ''}
        </summary>
        <div className="mt-2 grid gap-2">
          <input
            type="search"
            className={field}
            placeholder="Find in result…"
            value={filter}
            aria-label="Filter result lines"
            onChange={(evt) => search(evt.target.value)}
          />
          {filter && (
            <>
              <p>{hits.length} matching lines</p>
              <pre className="max-h-40 text-xs overflow-auto">
                {hits.slice(0, 100).join('\n').slice(0, 25000)}
              </pre>
            </>
          )}
          <Row>
            <Pick
              onClick={() =>
                saveBlob(
                  id + '.' + (filter ? 'txt' : ext),
                  new Blob([filter ? hits.join('\n') : value], { type: 'text/plain;charset=utf-8' })
                )
              }
            >
              {filter ? 'Save matches' : 'Save .' + ext}
            </Pick>
            <Pick
              onClick={() =>
                saveBlob(
                  id + '.json',
                  new Blob([JSON.stringify({ tool: id, mode: e.mode, result: value }, null, 2)], {
                    type: 'application/json'
                  })
                )
              }
            >
              JSON report
            </Pick>
            {rows.length > 1 && (
              <Pick
                onClick={() =>
                  saveBlob(
                    id + '-preview.csv',
                    new Blob([Papa.unparse(rows, { escapeFormulae: true })], { type: 'text/csv' })
                  )
                }
              >
                Table preview CSV
              </Pick>
            )}
          </Row>
        </div>
      </details>
      <Variants e={e} primary={{ value, downloads }} />
      {downloads.length > 1 && (
        <details>
          <summary className={muted + ' cursor-pointer'}>Choose files · {downloads.length}</summary>
          <div className="grid gap-1 my-2">
            {downloads.map((d, i) => (
              <label className={muted + ' wrap-anywhere'} key={d.name + String(i)}>
                <input
                  type="checkbox"
                  checked={picked.includes(i)}
                  onChange={() =>
                    pick(picked.includes(i) ? picked.filter((j) => j !== i) : [...picked, i])
                  }
                />{' '}
                {d.name} · {d.blob.size} B
              </label>
            ))}
          </div>
          <button
            type="button"
            className={chip}
            disabled={!picked.length}
            onClick={() => {
              for (const i of picked)
                if (downloads[i]) saveBlob(downloads[i].name, downloads[i].blob)
            }}
          >
            Download selected ({picked.length})
          </button>
          <ZipButton name={id} items={downloads.filter((_, i) => picked.includes(i))} />
        </details>
      )}
    </div>
  )
}
