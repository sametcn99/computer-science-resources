import { workerURL } from '../worker-url'
import { useEffect, useState, useRef } from 'react'
import { field, muted } from '../../start/ui'
import { config } from '../config'
import { Pick, Row, Range, Lines } from './controls'
import type { Editor } from './session'
import { signature } from '../../../kit/files'

function PreviewPages({ file, onPick }: { file?: File; onPick: (page: string) => void }) {
  const [page, start] = useState(1),
    [status, report] = useState('')
  const [images, show] = useState<{ url: string; n: string }[]>([])
  const ref = useRef<Worker | null>(null)
  useEffect(() => {
    const urls: string[] = []
    const w = new Worker(workerURL('lab'))
    ref.current = w
    report('Loading pages locally…')
    const timeout = setTimeout(() => {
      w.terminate()
      report('Preview timed out.')
    }, 30000)
    w.onmessage = ({ data }) => {
      if (data.ready) return
      if (data.error && page === 1 && !urls.length && data.error.match(/page|range/i) && !single) {
        single = true
        send('1')
        return
      }
      clearTimeout(timeout)
      report(data.error || data.value)
      show(
        (data.downloads ?? []).map((d: { name: string; blob: Blob }) => {
          const url = URL.createObjectURL(d.blob)
          urls.push(url)
          return { url, n: d.name.match(/\d+/)?.[0] ?? '' }
        })
      )
      w.terminate()
    }
    let single = false
    function send(text: string) {
      w.postMessage({
        id: 'pdf-thumbnails',
        engine: 'pdf',
        text,
        other: '',
        files: file ? [file] : []
      })
    }
    send(page === 1 ? '1-2' : String(page))
    return () => {
      clearTimeout(timeout)
      w.terminate()
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [file, page])
  return (
    <div className="grid gap-2">
      <Row>
        <Pick onClick={() => start(Math.max(1, page - 1))}>Previous page</Pick>
        <Pick onClick={() => start(page + 1)}>Next page</Pick>
        <Pick
          onClick={() => {
            ref.current?.terminate()
            report('Stopped.')
          }}
        >
          Stop preview
        </Pick>
      </Row>
      <p role="status">{status}</p>
      <div className="grid grid-cols-2 gap-2">
        {images.map(({ url, n }) => (
          <button
            key={url}
            type="button"
            onClick={() => onPick(n)}
            className="rounded border border-(--slate-6) p-1 hover:border-(--mint-8)"
          >
            {/* biome-ignore lint/performance/noImgElement: PDFium produces local thumbnails. */}
            <img alt={'Page ' + n} className="w-full max-h-44 object-contain" src={url} />
            Page {n}
          </button>
        ))}
      </div>
    </div>
  )
}
function Media({ e }: { e: Editor }) {
  const file = e.files[0]
  const [url, show] = useState(''),
    [duration, set] = useState(0)
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    show(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const seek = Number(e.text) || 0,
    length = Number(e.other) || 0
  const clip = config[e.id].engine === 'video',
    frame = e.id === 'video-frame',
    eq = e.id === 'audio-eq'
  const max = e.id.startsWith('audio-')
    ? 30
    : e.id === 'video-reverse'
      ? 4
      : e.id === 'video-gif'
        ? 8
        : 15
  return (
    <>
      {e.id === 'media-info' && (
        <Row>
          {config[e.id].modes?.map((mode) => (
            <Pick key={mode} active={mode === e.mode} onClick={() => e.edit({ mode, text: mode })}>
              {mode} tracks
            </Pick>
          ))}
        </Row>
      )}
      {e.id === 'media-subs' && (
        <Row>
          {['All', 'tr', 'en', 'de', 'fr', 'es'].map((text) => (
            <Pick key={text} active={text === e.text} onClick={() => e.edit({ text })}>
              {text}
            </Pick>
          ))}
        </Row>
      )}
      {e.id === 'media-codecs' && (
        <Pick onClick={() => e.edit({ text: file?.name ?? 'Audio and video codecs' })}>
          Use file name as report title
        </Pick>
      )}
      {file && url && (
        <video
          className="max-w-full max-h-56 mx-auto min-w-0"
          src={url}
          ref={ref}
          controls
          playsInline
          muted
          preload="metadata"
          onLoadedMetadata={(ev) => {
            const d = ev.currentTarget.duration
            set(Number.isFinite(d) ? d : 0)
          }}
        />
      )}
      {clip && (
        <>
          <Range
            name="Start"
            min={0}
            max={duration || Math.max(2, seek)}
            step={0.01}
            unit=" s"
            value={seek}
            change={(text) => {
              e.edit({ text })
              if (ref.current) ref.current.currentTime = +text
            }}
          />
          {!frame && !eq && (
            <>
              <Range
                name="Clip length"
                min={0.05}
                max={max}
                step={0.05}
                unit=" s"
                value={length}
                change={(other) => e.edit({ other })}
              />
              <p>
                End at {(seek + length).toFixed(2)} s{' '}
                {duration && seek + length > duration ? '· extends beyond this file' : ''}
              </p>
            </>
          )}
          {file && (
            <Row>
              <Pick onClick={() => e.edit({ text: (ref.current?.currentTime ?? 0).toFixed(2) })}>
                Set start here
              </Pick>
              {!frame && !eq && (
                <Pick
                  onClick={() =>
                    e.edit({
                      other: Math.min(
                        max,
                        Math.max(0.05, (ref.current?.currentTime ?? 0) - seek)
                      ).toFixed(2)
                    })
                  }
                >
                  Set end here
                </Pick>
              )}
            </Row>
          )}
        </>
      )}
    </>
  )
}
export function FileList({ e }: { e: Editor }) {
  const move = (from: number, to: number) => {
    if (from === to || from < 0 || from >= e.files.length || to < 0 || to >= e.files.length) return
    const list = e.files.slice(),
      pages = (e.options.pages ?? '').split('\n')
    while (pages.length < list.length) pages.push('all')
    list.splice(to, 0, ...list.splice(from, 1))
    pages.splice(to, 0, ...pages.splice(from, 1))
    e.edit({ files: list, options: { ...e.options, pages: pages.join('\n') } })
  }
  const [open, view] = useState(-1)
  const merge = e.id === 'pdf-merge'
  return (
    <>
      {e.files.map((file, i) => {
        const pages = (e.options.pages ?? '').split('\n')
        const change = (v: string) => {
          while (pages.length <= i) pages.push('all')
          pages[i] = v
          e.set('pages', pages.join('\n'))
        }
        return (
          <fieldset
            key={file.name + String(i)}
            className="min-w-0 m-0 border-0 grid gap-2 rounded-lg p-2 bg-(--slate-3)"
            aria-label={'File ' + (i + 1)}
            draggable
            onDragStart={(evt) => evt.dataTransfer.setData('text/x-order', String(i))}
            onDragOver={(evt) => evt.preventDefault()}
            onDrop={(evt) => {
              evt.preventDefault()
              const value = evt.dataTransfer.getData('text/x-order')
              if (/^\d+$/.test(value)) move(Number(value), i)
            }}
          >
            <Row>
              <span className="mr-auto">
                {i + 1}. {file.name} · {file.size} B
              </span>
              <Pick title={'Move ' + file.name + ' up'} onClick={() => move(i, i - 1)}>
                ↑
              </Pick>
              <Pick title={'Move ' + file.name + ' down'} onClick={() => move(i, i + 1)}>
                ↓
              </Pick>
              {merge && <Pick onClick={() => view(open === i ? -1 : i)}>Preview pages</Pick>}
            </Row>
            {merge && (
              <>
                <label className={muted}>
                  Page order
                  <input
                    className={field}
                    value={pages[i] ?? 'all'}
                    placeholder="all or 3,1-2"
                    onChange={(a) => change(a.target.value)}
                  />
                </label>
                {open === i && (
                  <PreviewPages
                    file={file}
                    onPick={(n) => change(!pages[i] || pages[i] === 'all' ? n : pages[i] + ',' + n)}
                  />
                )}
              </>
            )}
          </fieldset>
        )
      })}
    </>
  )
}
function Bytes({ e }: { e: Editor }) {
  const f = e.files[0]
  const [head, read] = useState(new Uint8Array())
  const [start, offset] = useState(0)
  const bytes = f?.size ?? new TextEncoder().encode(e.text).length
  useEffect(() => {
    let live = true
    const b = f ?? new Blob([e.text])
    b.slice(start, start + 64)
      .arrayBuffer()
      .then(
        (buf) => {
          if (live) read(new Uint8Array(buf))
        },
        () => {
          if (live) read(new Uint8Array())
        }
      )
    return () => {
      live = false
    }
  }, [f, e.text, start])
  const hex = Array.from(head, (x) => x.toString(16).padStart(2, '0'))
  if (!bytes) return <p>Enter text or open a local file to inspect its bytes.</p>
  return (
    <>
      <p>
        {bytes.toLocaleString('en-US')} bytes ·{' '}
        {start === 0 ? signature(hex.join('')) + ' signature' : 'offset ' + start} ·{' '}
        {4 * Math.ceil(bytes / 3)} Base64 characters
      </p>
      <details>
        <summary className="cursor-pointer">Inspect bytes · 64-byte window</summary>
        <Range
          name="Byte offset"
          min={0}
          max={Math.max(1, bytes - 1)}
          value={Math.min(start, bytes - 1)}
          change={(v) => offset(Number(v))}
        />
        <div className="grid grid-cols-8 gap-1 mt-2">
          {hex.map((s, i) => (
            <span
              key={s + String(i)}
              className="text-center font-mono bg-(--slate-3) rounded py-1"
              title={String(start + i) + ' · ' + head[i]}
            >
              {s}
            </span>
          ))}
        </div>
      </details>
      {e.id === 'file-slice' && (
        <Pick onClick={() => e.edit({ other: start + ' ' + Math.min(start + 64, bytes) })}>
          Use visible byte range
        </Pick>
      )}
      {e.id === 'file-split' && Number(e.other) > 0 && (
        <p>
          {Math.ceil(bytes / Number(e.other))} parts at {e.other} bytes each
        </p>
      )}
      {e.id === 'hash-verify' && (
        <p>
          Reference · {e.other.trim().length} characters{' '}
          {e.other && !/^[a-f0-9]+$/i.test(e.other.trim()) ? '· check hexadecimal digits' : ''}
        </p>
      )}
    </>
  )
}
export default function Files({ e }: { e: Editor }) {
  const cfg = config[e.id]
  const [open, toggle] = useState(false)
  const pdf = e.id.startsWith('pdf-')
  if (cfg.engine === 'video' || cfg.engine === 'media') return <Media e={e} />
  if (pdf && e.id !== 'pdf-merge' && e.id !== 'pdf-blank')
    return (
      <>
        <Row>
          <Pick onClick={() => toggle(!open)}>Preview source pages</Pick>
          {cfg.label.includes('range') || cfg.label.includes('order') ? (
            <Pick onClick={() => e.edit({ text: '1' })}>First page</Pick>
          ) : null}
        </Row>
        {open && (
          <PreviewPages
            file={e.files[0]}
            onPick={(n) => {
              if (/page/i.test(cfg.label)) e.edit({ text: n })
            }}
          />
        )}
        {e.text.includes(',') && <Lines e={e} sep="," title="Reorder pages" />}
      </>
    )
  if (e.id === 'pdf-blank')
    return (
      <Range
        name="Pages"
        min={1}
        max={100}
        value={+e.text || 1}
        change={(text) => e.edit({ text })}
      />
    )
  return (
    <>
      {e.files.length > 1 && <FileList e={e} />}
      {e.id === 'pdf-merge' && (
        <p>
          <Pick
            onClick={() =>
              e.edit({
                text:
                  e.files.map((f) => f.name.replace(/\.pdf$/i, '')).join(' + ') ||
                  'Merged documents'
              })
            }
          >
            Title from document names
          </Pick>{' '}
          Choose two or more PDFs. Drag to reorder or use the arrow buttons. Set a page range for
          each document.
        </p>
      )}
      {!pdf && <Bytes e={e} />}
    </>
  )
}
