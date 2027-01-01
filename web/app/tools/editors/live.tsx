import { workerURL } from '../worker-url'
import { useEffect, useState } from 'react'
import { workerFor } from '../registry'
import { config } from '../config'
import { privateTool } from './storage'
import type { Editor } from './session'
import { Pick, Row } from './controls'

function Example({ e, mode }: { e: Editor; mode: string }) {
  const [result, show] = useState<{ value?: string; error?: string }>({})
  const { id, text, other, flags, options } = e
  useEffect(() => {
    let w: Worker | undefined,
      timer = 0
    const delay = setTimeout(() => {
      const finish = (value: { value?: string; error?: string }) => {
        clearTimeout(timer)
        show(value)
        w?.terminate()
      }
      try {
        w = new Worker(workerURL(workerFor(id)))
        w.onmessage = ({ data }) => {
          if (!data.ready) finish(data)
        }
        w.onerror = () => finish({ error: 'Preview unavailable.' })
        w.postMessage({ id, text, mode, flags, other, options })
        timer = window.setTimeout(
          () => finish({ error: 'Preview stopped. Try a smaller example.' }),
          2200
        )
      } catch {
        finish({ error: 'Preview unavailable.' })
      }
    }, 380)
    return () => {
      w?.terminate()
      clearTimeout(delay)
      clearTimeout(timer)
    }
  }, [id, text, other, flags, options, mode])
  const str = result.error ?? result.value
  return (
    <div className="min-w-0 grid gap-1">
      {mode !== e.mode && <Pick onClick={() => e.edit({ mode })}>Use {mode}</Pick>}
      <pre
        className={
          'text-xs whitespace-pre-wrap wrap-anywhere max-h-44 overflow-auto rounded-lg p-2 bg-(--slate-3) ' +
          (result.error ? 'text-(--amber-11)' : 'text-(--slate-12)')
        }
      >
        {str === undefined
          ? 'Preparing preview…'
          : str.length > 1400
            ? str.slice(0, 1400) + '…'
            : str || 'Empty result'}
      </pre>
    </div>
  )
}
export function Live({ e }: { e: Editor }) {
  const [compare, set] = useState('')
  const { id, text, other, options } = e
  const args = config[id]
  if (
    privateTool(id) ||
    !text ||
    text.length + other.length > 15000 ||
    e.files.length ||
    e.busy ||
    [
      'lab',
      'pictures',
      'files',
      'pretty',
      'qr-image',
      'generators',
      'fixtures',
      'samples',
      'uuid'
    ].includes(workerFor(id)) ||
    ['random', 'shuffle', 'date-random', 'text-permute', 'csv-sample', 'color-random'].includes(id)
  )
    return null
  const on = options.live === 'on'
  return (
    <>
      <Row>
        <Pick active={on} onClick={() => e.set('live', on ? 'off' : 'on')}>
          Live preview
        </Pick>
        {on && args.modes && (
          <select
            className="max-w-full min-w-0 rounded-lg p-2 bg-(--slate-3)"
            aria-label="Compare with"
            value={compare === e.mode ? '' : compare}
            onChange={(ev) => set(ev.target.value)}
          >
            <option value="">Compare with…</option>
            {args.modes
              .filter((m) => m !== e.mode)
              .map((m) => (
                <option key={m}>{m}</option>
              ))}
          </select>
        )}
      </Row>
      {on && (
        <div
          key={JSON.stringify([text, other, e.mode, e.flags, options])}
          className="grid min-w-0 gap-2"
        >
          <Example e={e} mode={e.mode} />
          {compare && compare !== e.mode && <Example e={e} mode={compare} />}
        </div>
      )}
    </>
  )
}
