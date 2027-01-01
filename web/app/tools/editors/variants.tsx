import { workerURL } from '../worker-url'
import { useState, useEffect } from 'react'
import { workerFor } from '../registry'
import { config } from '../config'
import { chip, muted } from '../../start/ui'
import { type Editor, saveBlob } from './session'
import { privateTool } from './storage'
import { type Artifact, extension, zipArtifacts } from './export'
import { Row, Pick } from './controls'

type Reply = { value: string; downloads?: Artifact[]; error?: string }
type Output = { mode: string; label: string; error?: string; items: Artifact[] }
function output(id: Editor['id'], mode: string, data: Reply): Output {
  const prefix =
    mode
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'output'
  const items = data.error
    ? []
    : data.downloads?.length
      ? data.downloads.map(({ name, blob }) => ({ name: prefix + '-' + name, blob }))
      : [
          {
            name: id + '-' + prefix + '.' + extension(id, mode, data.value),
            blob: new Blob([data.value], { type: 'text/plain;charset=UTF-8' })
          }
        ]
  return { mode, label: data.value?.slice(0, 700) ?? '', error: data.error, items }
}
export function ZipButton({ name, items }: { name: string; items: Artifact[] }) {
  const [busy, wait] = useState(false),
    [error, report] = useState('')
  return (
    <>
      <button
        type="button"
        className={chip}
        disabled={!items.length || busy}
        onClick={async () => {
          wait(true)
          try {
            saveBlob(name + '.zip', await zipArtifacts(items))
            report('')
          } catch (err) {
            report(err instanceof Error ? err.message : 'Unable to create the archive.')
          } finally {
            wait(false)
          }
        }}
      >
        {busy ? 'Packing…' : 'Download ZIP (' + items.length + ')'}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  )
}
function Batch({
  e,
  modes,
  primary,
  cancel
}: {
  e: Editor
  modes: string[]
  primary: Reply
  cancel: () => void
}) {
  const [rows, add] = useState<Output[]>([])
  const [excluded, exclude] = useState<string[]>([])
  const { id, text, other, flags, files, options, mode: active } = e
  const engine = config[id].engine
  // Each mount owns a frozen set of controls. Closing the comparison or editing the input stops the current worker.
  const [snapshot] = useState(() => ({
    id,
    text,
    other,
    flags,
    files,
    options,
    active,
    primary,
    engine,
    modes
  }))
  useEffect(() => {
    const { id, engine, modes, active, primary, text, other, files, flags, options } = snapshot
    let index = 0,
      worker: Worker | undefined,
      timer = 0,
      cancelled = false,
      total = 0
    function next() {
      if (cancelled || index >= modes.length) return
      const mode = modes[index++]
      function finish(data: Reply) {
        if (cancelled) return
        window.clearTimeout(timer)
        worker?.terminate()
        worker = undefined
        const row = output(id, mode, data)
        total += row.items.reduce((n, a) => n + a.blob.size, 0)
        if (total > 32_000_000) {
          row.items = []
          row.error = 'Comparison exceeds 32 MB. Run this mode separately.'
        }
        add((prev) => [...prev, row])
        next()
      }
      const error = (message: string) => finish({ value: '', error: message })
      if (mode === active) {
        finish(primary)
        return
      }
      if (total >= 32_000_000) {
        error('Try fewer modes.')
        return
      }
      try {
        const w = new Worker(workerURL(workerFor(id)))
        worker = w
        w.onmessage = ({ data }) => {
          if (!data.ready && worker === w) finish(data)
        }
        w.onerror = () => {
          if (worker === w) error('Worker unavailable. Check the offline engine.')
        }
        const settings = { ...options }
        if (id === 'mix') delete settings.share
        if (id === 'gradient') delete settings.angle
        w.postMessage({
          id,
          text,
          other,
          flags,
          mode,
          files,
          file: files[0],
          engine,
          options: settings
        })
        timer = window.setTimeout(() => error('Stopped at the time limit.'), engine ? 120000 : 6000)
      } catch {
        error('Unable to start this mode.')
      }
    }
    const start = window.setTimeout(next, 0)
    return () => {
      cancelled = true
      window.clearTimeout(start)
      window.clearTimeout(timer)
      worker?.terminate()
    }
  }, [snapshot])
  const items = rows.filter((r) => !excluded.includes(r.mode)).flatMap((r) => r.items)
  return (
    <div className="grid gap-2 min-w-0">
      <Row>
        <span role="status">
          {rows.length} / {modes.length} modes
        </span>
        <Pick onClick={cancel}>
          {rows.length < modes.length ? 'Cancel comparison' : 'Change selection'}
        </Pick>
      </Row>
      {rows.map((row) => (
        <div key={row.mode} className="min-w-0 rounded-lg bg-(--slate-3) p-2 grid gap-1">
          <label>
            <input
              type="checkbox"
              checked={!!row.items.length && !excluded.includes(row.mode)}
              disabled={!row.items.length}
              onChange={(ev) =>
                exclude(
                  ev.target.checked
                    ? excluded.filter((v) => v !== row.mode)
                    : [...excluded, row.mode]
                )
              }
            />{' '}
            {row.mode}
          </label>
          {row.error ? (
            <p className="text-(--amber-11)">{row.error}</p>
          ) : (
            <>
              <pre className="text-xs whitespace-pre-wrap wrap-anywhere overflow-auto max-h-40">
                {row.label}
              </pre>
              <Row>
                {row.items.map(({ name, blob }) => (
                  <Pick key={name} onClick={() => saveBlob(name, blob)}>
                    {name} · {blob.size.toLocaleString('en-US')} B
                  </Pick>
                ))}
              </Row>
            </>
          )}
        </div>
      ))}
      {rows.length === modes.length && <ZipButton name={id + '-outputs'} items={items} />}
    </div>
  )
}
export function Variants({ e, primary }: { e: Editor; primary: Reply }) {
  const { id, mode } = e,
    list = config[id].modes
  const [selected, pick] = useState([mode]),
    [running, start] = useState(false)
  if (
    !list ||
    list.length < 2 ||
    privateTool(id) ||
    ['units', 'pictures', 'files', 'qr-image'].includes(workerFor(id))
  )
    return null
  return (
    <details
      onToggle={(ev) => {
        if (!ev.currentTarget.open) start(false)
      }}
    >
      <summary className={muted + ' cursor-pointer'}>Compare & download modes</summary>
      <div className="grid gap-2 mt-2">
        {running ? (
          <Batch e={e} modes={selected} primary={primary} cancel={() => start(false)} />
        ) : (
          <>
            <p className={muted}>
              Choose up to six modes for this input. Each runs separately. Modes expecting a
              different format may report an error.
            </p>
            <Row>
              {list.map((v) => (
                <label className={muted} key={v}>
                  <input
                    type="checkbox"
                    checked={selected.includes(v)}
                    disabled={selected.length >= 6 && !selected.includes(v)}
                    onChange={(ev) =>
                      pick(ev.target.checked ? [...selected, v] : selected.filter((x) => x !== v))
                    }
                  />{' '}
                  {v}
                </label>
              ))}
            </Row>
            <button
              type="button"
              className={chip}
              disabled={selected.length < 2}
              onClick={() => start(true)}
            >
              Compare selected modes
            </button>
          </>
        )}
      </div>
    </details>
  )
}
