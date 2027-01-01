import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { chip, muted, field } from '../../start/ui'
import type { Editor } from './session'
export const tag = chip + ' py-1 wrap-anywhere max-w-full'
export function Secret({
  label,
  value,
  busy,
  change
}: {
  label: string
  value: string
  busy: boolean
  change: (s: string) => void
}) {
  const inputId = useId()
  const [visible, reveal] = useState(false)
  return (
    <div className="grid gap-2">
      <label className={muted} htmlFor={inputId}>
        {label}
        {visible ? (
          <textarea
            id={inputId}
            className={field}
            rows={2}
            autoComplete="off"
            spellCheck={false}
            readOnly={busy}
            value={value}
            onChange={(evt) => change(evt.target.value)}
          />
        ) : (
          <input
            id={inputId}
            className={field}
            autoComplete="new-password"
            type="password"
            readOnly={busy || /[\r\n]/.test(value)}
            value={value}
            onChange={(evt) => change(evt.target.value)}
            onPaste={(evt) => {
              const s = evt.clipboardData.getData('text')
              if (!busy && /[\r\n]/.test(s)) {
                evt.preventDefault()
                change(s)
              }
            }}
          />
        )}
      </label>
      <Row>
        <Pick active={visible} onClick={() => reveal(!visible)}>
          {visible ? 'Hide sensitive field' : 'Reveal or edit multiple lines'}
        </Pick>
      </Row>
    </div>
  )
}
export function Pick({
  children,
  onClick,
  active,
  title
}: {
  children: ReactNode
  onClick: () => void
  active?: boolean
  title?: string
}) {
  return (
    <button type="button" title={title} className={tag} aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  )
}
export function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 min-w-0">{children}</div>
}
export function Range({
  name,
  value,
  min,
  max,
  step = 1,
  change,
  unit = ''
}: {
  name: string
  value: number
  min: number
  max: number
  step?: number
  change: (v: string) => void
  unit?: string
}) {
  const valid = Number.isFinite(value) && value >= min && value <= max
  return (
    <label className={muted + ' grid gap-1'}>
      <span className="flex justify-between">
        {name}
        <span className="font-mono tabular-nums text-(--mint-11)">
          {valid ? String(value) + unit : 'Use ' + min + '–' + max + unit}
        </span>
      </span>
      <input
        className="w-full min-h-6 accent-(--mint-9)"
        aria-label={name}
        type="range"
        aria-invalid={!valid}
        value={Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min}
        min={min}
        max={max}
        step={step}
        onChange={(ev) => change(ev.target.value)}
      />
    </label>
  )
}
export function Toggle({
  e,
  name,
  values,
  label
}: {
  e: Editor
  name: string
  values: string[]
  label: string
}) {
  return (
    <Row>
      <span className={muted}>{label}</span>
      {values.map((x) => (
        <Pick key={x} active={x === (e.options[name] ?? values[0])} onClick={() => e.set(name, x)}>
          {x}
        </Pick>
      ))}
    </Row>
  )
}
export function Grid({
  rows,
  header = true,
  cell,
  heat = false
}: {
  rows: string[][]
  header?: boolean
  cell?: (i: number, j: number) => void
  heat?: boolean
}) {
  const [page, go] = useState(0),
    [query, search] = useState('')
  const data = rows
    .map((r, i) => ({ r, i }))
    .slice(header ? 1 : 0)
    .filter(({ r }) => !query || r.some((s) => s.toLowerCase().includes(query.toLowerCase())))
  const max = Math.max(0, Math.ceil(data.length / 10) - 1),
    n = Math.min(page, max)
  return (
    <div className="min-w-0 grid gap-2">
      {rows.length > 10 && (
        <input
          aria-label="Filter preview"
          className={field}
          type="search"
          placeholder="Filter preview…"
          value={query}
          onChange={(evt) => {
            go(0)
            search(evt.target.value)
          }}
        />
      )}
      <div className="overflow-auto max-h-72 rounded-lg border border-(--slate-6)">
        <table className="w-full text-left text-xs tabular-nums border-collapse">
          {header && (
            <thead className="sticky top-0 bg-(--slate-4)">
              <tr>
                {rows[0]?.slice(0, 32).map((s, j) => (
                  <th key={String(j) + s} className="px-3 py-2 max-w-52 truncate" scope="col">
                    {s.slice(0, 150)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {data.slice(n * 10, n * 10 + 10).map(({ r, i }) => (
              <tr key={'row' + i} className="odd:bg-(--slate-3) hover:bg-(--mint-3)">
                {r.slice(0, 32).map((v, j) => (
                  <td
                    key={String(j) + ':' + v.slice(0, 15)}
                    className="px-3 py-2 max-w-56 truncate"
                    title={v.slice(0, 500)}
                    style={
                      heat && Number.isFinite(+v)
                        ? {
                            backgroundColor:
                              'rgb(63 204 162 / ' +
                              Math.min(0.55, Math.log1p(Math.abs(+v)) * 0.08) +
                              ')'
                          }
                        : undefined
                    }
                  >
                    {cell ? (
                      <button
                        type="button"
                        className="hover:underline min-h-6 text-left"
                        onClick={() => cell(i, j)}
                      >
                        {v.slice(0, 100) || '∅'}
                      </button>
                    ) : (
                      v.slice(0, 200)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {max > 0 && (
        <Row>
          <Pick onClick={() => go(Math.max(n - 1, 0))}>Previous</Pick>
          <span className={muted}>
            {n + 1} / {max + 1} · {data.length} rows
          </span>
          <Pick onClick={() => go(Math.min(n + 1, max))}>Next</Pick>
        </Row>
      )}
    </div>
  )
}
export function Lines({
  e,
  second = false,
  sep = '\n',
  title = 'Arrange rows'
}: {
  e: Editor
  second?: boolean
  sep?: string
  title?: string
}) {
  const key = second ? 'other' : 'text'
  const list = e[key].split(sep)
  if (list.length < 2 || list.length > 200) return null
  const move = (i: number, to: number) => {
    if (to < 0 || to >= list.length || to === i) return
    const next = list.slice()
    next.splice(to, 0, ...next.splice(i, 1))
    e.edit({ [key]: next.join(sep) })
  }
  return (
    <details>
      <summary className={muted + ' cursor-pointer'}>
        {title} · {list.length}
      </summary>
      <div className="max-h-56 overflow-auto mt-2 grid gap-1">
        {list.map((s, i) => (
          <fieldset
            className="flex items-center gap-1 min-w-0 border-0 p-0 m-0"
            aria-label={'Row ' + (i + 1)}
            draggable
            key={String(i) + s}
            onDragStart={(a) => a.dataTransfer.setData('text/x-row-index', String(i))}
            onDragOver={(a) => a.preventDefault()}
            onDrop={(a) => {
              a.preventDefault()
              const v = a.dataTransfer.getData('text/x-row-index')
              if (/^\d+$/.test(v) && +v < list.length) move(+v, i)
            }}
          >
            <span className="truncate text-xs mr-auto">
              {i + 1} · {s.slice(0, 100) || 'Blank'}
            </span>
            <Pick title={'Move row ' + (i + 1) + ' up'} onClick={() => move(i, i - 1)}>
              ↑
            </Pick>
            <Pick title={'Move row ' + (i + 1) + ' down'} onClick={() => move(i, i + 1)}>
              ↓
            </Pick>
            <Pick
              title={'Remove row ' + (i + 1)}
              onClick={() => e.edit({ [key]: list.filter((_, j) => j !== i).join(sep) })}
            >
              ×
            </Pick>
          </fieldset>
        ))}
      </div>
    </details>
  )
}
