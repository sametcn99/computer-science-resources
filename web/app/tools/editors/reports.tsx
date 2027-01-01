import { useState } from 'react'
import { Repairs } from './repairs'
import { config } from '../config'
import { type Tool, workerFor } from '../registry'
import { chip, muted } from '../../start/ui'
import { Pick, Row } from './controls'
import { ZipButton } from './variants'
import { saveBlob } from './session'
import { extension, type Artifact } from './export'
import type { Editor } from './session'

export function scheduleRows(value: string, mode: string) {
  const zone = mode === 'Local' ? undefined : mode
  const calendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'shortOffset'
  })
  const dates = new Map<string, string[]>()
  for (const s of value.split('\n').slice(0, 10)) {
    const date = new Date(s.split(' · ').at(-1)!)
    if (!Number.isFinite(+date)) continue
    const key = calendar.format(date)
    const group = dates.get(key) ?? []
    group.push(clock.format(date))
    dates.set(key, group)
  }
  return [...dates]
}
function Calendar({ value, mode }: { value: string; mode: string }) {
  const dates = scheduleRows(value, mode)
  if (!dates.length) return null
  return (
    <div className="grid gap-2">
      <p className={muted}>
        Upcoming runs · {mode === 'Local' ? Intl.DateTimeFormat().resolvedOptions().timeZone : mode}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {dates.map(([day, times]) => (
          <div className="p-2 rounded-lg bg-(--slate-3) grid gap-1" key={day}>
            <strong>{day}</strong>
            {times.map((t) => (
              <span key={t} className="tabular-nums text-(--mint-11) text-sm">
                {t}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
function Diff({ value }: { value: string }) {
  const [only, filter] = useState(false)
  const lines = value
    .split('\n')
    .slice(2)
    .map((s, i) => ({ s, n: i + 1, added: s.startsWith('+ '), removed: s.startsWith('- ') }))
  if (!lines.length) return null
  return (
    <div className="grid gap-2">
      <label className={muted}>
        <input type="checkbox" checked={only} onChange={(ev) => filter(ev.target.checked)} /> Only
        changes
      </label>
      <div className="max-h-60 overflow-auto text-xs font-mono">
        {lines
          .filter((l) => !only || l.added || l.removed)
          .slice(0, 500)
          .map(({ s, n, added, removed }) => (
            <div
              key={n}
              className={
                'px-2 py-1 whitespace-pre-wrap wrap-anywhere ' +
                (added
                  ? 'bg-(--mint-3) text-(--mint-11)'
                  : removed
                    ? 'bg-(--amber-3) text-(--amber-11)'
                    : 'text-(--soft)')
              }
            >
              {s}
            </div>
          ))}
      </div>
      {lines.length > 500 && (
        <p className={muted}>Showing up to 500 lines. Download includes the full diff.</p>
      )}
    </div>
  )
}
function Parts({ id, value }: { id: Tool; value: string }) {
  const [selected, select] = useState<number[] | null>(null)
  const chunks = id === 'json-chunks'
  let rows: string[]
  if (chunks) {
    try {
      rows = (JSON.parse(value) as unknown[]).map((row) => JSON.stringify(row, null, 2))
    } catch {
      return null
    }
  } else rows = value.split('\n')
  if (rows.length < 2 || rows.length > 200) return null
  const list = rows.map((s, i) => ({ s, i })).filter(({ i }) => !selected || selected.includes(i))
  const items: Artifact[] = chunks
    ? list.map(({ s, i }) => ({
        name: 'part-' + String(i + 1).padStart(3, '0') + '.json',
        blob: new Blob([s], { type: 'application/json' })
      }))
    : []
  return (
    <details>
      <summary className={muted + ' cursor-pointer'}>
        Choose {chunks ? 'batches' : 'result lines'} · {list.length} / {rows.length}
      </summary>
      <div className="my-2 grid gap-2 min-w-0">
        <Row>
          <Pick onClick={() => select(null)}>All</Pick>
          <Pick onClick={() => select([])}>None</Pick>
          {chunks ? (
            <ZipButton items={items} name="json-batches" />
          ) : (
            <button
              type="button"
              className={chip}
              disabled={!list.length}
              onClick={() =>
                saveBlob(
                  id + '-selection.txt',
                  new Blob([list.map((r) => r.s).join('\n')], { type: 'text/plain;charset=UTF-8' })
                )
              }
            >
              Save selection
            </button>
          )}
        </Row>
        <div className="grid gap-1 max-h-44 overflow-auto">
          {rows.map((s, i) => (
            <label className="text-xs tabular-nums truncate" key={String(i) + s.slice(0, 10)}>
              <input
                type="checkbox"
                checked={!selected || selected.includes(i)}
                onChange={(ev) => {
                  const old = selected ?? rows.map((_, n) => n)
                  select(ev.target.checked ? [...old, i] : old.filter((n) => n !== i))
                }}
              />{' '}
              {chunks ? 'Part ' : ''}
              {i + 1} · {s.slice(0, 90)}
            </label>
          ))}
        </div>
      </div>
    </details>
  )
}
export function Reports({ e, value }: { e: Editor; value: string }) {
  if (e.id === 'json-repair') return <Repairs e={e} value={value} />
  if (e.id === 'cron') return <Calendar value={value} mode={e.mode} />
  if (e.id === 'diff') return <Diff value={value} />
  if (
    e.id === 'json-chunks' ||
    [
      'units',
      'base',
      'metrics',
      'maths',
      'words',
      'lines',
      'samples',
      'uuid',
      'fixtures',
      'calendar',
      'clockwork',
      'planning',
      'addresses',
      'bytestrings',
      'editing'
    ].includes(workerFor(e.id))
  )
    return <Parts id={e.id} value={value} />
  if (!config[e.id].file && workerFor(e.id) === 'pretty') {
    const before = new TextEncoder().encode(e.text).length,
      after = new TextEncoder().encode(value).length
    return (
      <p className={muted}>
        .{extension(e.id, e.mode, value)} ·{' '}
        {value === e.text
          ? 'Formatting unchanged'
          : (after - before >= 0 ? '+' : '') +
            (after - before) +
            ' bytes · ' +
            (value.includes('\r\n') ? 'CRLF' : 'LF')}
      </p>
    )
  }
  return null
}
