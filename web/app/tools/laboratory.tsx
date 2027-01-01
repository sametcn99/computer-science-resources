'use client'
import { refreshInstalledKit } from '../start/kit'
import { workerURL } from './worker-url'
import { useEffect, useState, useRef, useEffectEvent } from 'react'
import {
  FolderOpen,
  FlaskConical,
  Play,
  Download,
  Square,
  ArrowLeft,
  ArrowRight,
  Copy,
  HardDrive,
  FileOutput,
  SquareTerminal,
  Trash2
} from 'lucide-react'
import { action, chip, box, heading, field, muted } from '../start/ui'
import { config } from './config'
import type { ToolEvents } from './workbench'
import type { Tool } from './registry'
import { Secret } from './editors/controls'
import { Panel } from './editors/panel'
import { Results } from './editors/results'
import { type SqliteData, SqliteReport } from './editors/sqlite'
import { useEditor } from './editors/session'
export type Pack = {
  hashes: Record<string, string>
  integrity?: string
  url: string
  files: string[]
  bytes: number
}
type DownloadFile = { name: string; blob: Blob }
type Result = {
  value: string
  summary?: string
  sqlite?: SqliteData
  downloads?: DownloadFile[]
  nodes?: { label: string; start: number; end: number }[]
  steps?: string[]
}
const cacheName = 'csbuddy-tool-engines'
const accepts: Record<string, string> = {
  image: 'image/png,image/webp,image/jpeg',
  data: '.csv,.parquet',
  db: '.db,.sqlite,.sqlite3',
  pdf: '.pdf',
  wasm: '.wasm',
  archive: '.zip,.tar,.7z,.tar.gz,.tgz,.rar',
  media: 'audio/*,video/*,.mkv',
  video: 'video/*,.mkv',
  gzip: '.gz',
  br: '.br',
  animation: 'image/gif',
  audio: 'audio/*,video/*,.mkv',
  zst: '.zst,.zstd'
}
const size = (n: number) =>
  n < 1000
    ? n + ' B'
    : n < 1000000
      ? (n / 1000).toFixed(1) + ' kB'
      : (n / 1000000).toFixed(1) + ' MB'
const names: Record<string, string> = {
  photon: 'Photon',
  raster: 'resvg',
  jxl: 'JPEG XL',
  qoi: 'QOI',
  brotli: 'Brotli',
  checksums: 'Hash WASM',
  documents: 'PDF-Lib',
  jq: 'jq',
  explorer: 'Data explorer',
  colours: 'Culori',
  metadata: 'exifr',
  bundles: 'File utilities',
  duck: 'DuckDB',
  syntax: 'Tree-sitter',
  graph: 'Graphviz',
  barcode: 'ZXing',
  codecs: 'jSquash',
  sqlite: 'SQLite',
  transpile: 'esbuild',
  wat: 'WABT',
  archive: 'libarchive',
  media: 'MediaInfo',
  zstd: 'Zstandard',
  postgres: 'PostgreSQL',
  pdf: 'PDFium',
  ocr: 'Tesseract',
  typst: 'Typst',
  video: 'FFmpeg',
  mermaid: 'Mermaid',
  favicon: 'Icon generator'
}
function Artifact({ item, step }: { item: DownloadFile; step?: string }) {
  const [url, setURL] = useState('')
  useEffect(() => {
    let active = true
    let url = ''
    async function build() {
      let blob = item.blob
      if (step && blob.type === 'image/svg+xml') {
        const svg = await blob.text()
        const mark = svg.replace(
          /<title>([^<]*)<\/title>(\s*<ellipse fill=")[^"]+"/g,
          (all, label, head) =>
            label.replaceAll('&#45;', '-') === step
              ? '<title>' + label + '</title>' + head + '#ffbd74"'
              : all
        )
        blob = new Blob([mark], { type: blob.type })
      }
      if (!active) return
      url = URL.createObjectURL(blob)
      setURL(url)
    }
    void build()
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [item, step])
  if (!url) return null
  return (
    <div className="p-3 rounded-xl border border-(--slate-5) bg-black/15 min-w-0">
      {item.blob.type.startsWith('image/') && (
        /* biome-ignore lint/performance/noImgElement: Workers create temporary local object URLs. */
        <img
          className="block mx-auto max-w-full max-h-80 object-contain rounded-md mb-3"
          alt={item.name + ' preview'}
          src={url}
        />
      )}
      {item.blob.type.startsWith('audio/') && (
        /* biome-ignore lint/a11y/useMediaCaption: The audio preview is the user's own local export. */
        <audio className="w-full mb-3" controls preload="metadata" src={url} />
      )}
      {item.blob.type.startsWith('video/') && (
        <video className="max-w-full max-h-72 mx-auto mb-3" src={url} muted controls playsInline />
      )}
      <a
        href={url}
        download={item.name}
        className="flex gap-2 items-center justify-between text-sm text-(--mint-9) hover:underline min-h-10"
      >
        <Download className="shrink-0" />
        <span className="mr-auto wrap-anywhere">{item.name}</span>
        <span className="text-xs text-(--soft) shrink-0">{size(item.blob.size)}</span>
      </a>
    </div>
  )
}
export function OfflinePack({ pack, engine }: { pack: Pack; engine: string }) {
  const [saved, setSaved] = useState(false),
    [pending, setPending] = useState(false),
    [status, report] = useState('')
  useEffect(() => {
    if (!('caches' in window)) {
      report('Offline storage is unavailable in this browser.')
      return
    }
    let active = true
    Promise.all(pack.files.map((name) => caches.match(pack.url + name, { cacheName })))
      .then((entries) => {
        if (active) setSaved(entries.every(Boolean))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [pack])
  async function change() {
    setPending(true)
    report('')
    try {
      const cache = await caches.open(cacheName)
      if (!saved) {
        // Keep the previous package until all files pass integrity checks.
        const download = (cacheMode: RequestCache) =>
          cache.addAll(
            pack.files.map(
              (n) =>
                new Request(pack.url + n, {
                  credentials: 'omit',
                  redirect: 'error',
                  cache: cacheMode,
                  integrity: pack.hashes[n]
                })
            )
          )
        try {
          await download('default')
        } catch (error) {
          if (!navigator.onLine || !(error instanceof TypeError)) throw error
          report('Download interrupted. Retrying with fresh files…')
          await download('reload')
        }
      }
      // An older offline shell still needs its old engine if the kit update fails.
      const ready = !saved && (await refreshInstalledKit().catch(() => null))
      if (ready === null) {
        setSaved(true)
        report('Engine saved. Reconnect and update offline Start under Customize → Transfer.')
        return
      }
      for (const item of await cache.keys()) {
        const path = new URL(item.url).pathname
        if (
          path.startsWith('/start-engines/' + engine + '-') &&
          (saved || !path.startsWith(pack.url))
        )
          await cache.delete(item)
      }
      setSaved(!saved)
      report(
        saved
          ? 'Engine removed.'
          : ready
            ? 'Saved. Open Start to use this engine offline.'
            : 'Saved. Enable offline Start under Customize → Transfer to use it offline.'
      )
    } catch (error) {
      report(
        !('caches' in window) || (error instanceof DOMException && error.name === 'SecurityError')
          ? 'Browser storage is blocked. Allow site storage to save engines.'
          : error instanceof DOMException && error.name === 'QuotaExceededError'
            ? 'Not enough storage. Free up space for ' + size(pack.bytes) + ' and try again.'
            : !navigator.onLine
              ? 'You are offline. Reconnect and try again.'
              : saved
                ? 'Could not remove the engine. Check browser storage.'
                : 'Could not save the complete engine. Reload this page while online and try again.'
      )
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="flex gap-3 flex-wrap items-center text-xs text-(--soft)">
      <span>
        {names[engine]} · {size(pack.bytes)} package
      </span>
      <button type="button" disabled={pending} className={chip} onClick={change}>
        <HardDrive />
        {pending ? 'Updating…' : saved ? 'Remove offline engine' : 'Save engine offline'}
      </button>
      <a className="underline" href="/notices" target="_blank" rel="noreferrer">
        Licenses<span className="sr-only"> (opens in a new tab)</span>
      </a>
      {status && <span role="status">{status}</span>}
    </div>
  )
}
export function useEnginePack(engine: string, ready?: () => void) {
  const [pack, describe] = useState<Pack>()
  const notify = useEffectEvent(() => ready?.())
  useEffect(() => {
    const info = new Worker(workerURL('lab'))
    info.onmessage = ({ data }) => {
      if (data.info) {
        describe(data.info)
        info.terminate()
        notify()
      }
    }
    info.postMessage({ info: true, engine })
    return () => info.terminate()
  }, [engine])
  return pack
}

export default function Laboratory({ id, ready, onSuccess }: { id: Tool } & ToolEvents) {
  const args = config[id],
    engine = args.engine!
  const [text, write] = useState(''),
    [other, setOther] = useState(args.second ?? ''),
    [mode, choose] = useState(args.modes?.[0] ?? '')
  const [files, setFiles] = useState<File[]>([]),
    [result, show] = useState<Result>(),
    [message, say] = useState(''),
    pack = useEnginePack(engine, ready)
  const [busy, wait] = useState(false),
    [step, move] = useState(0),
    [playing, play] = useState(false),
    [active, select] = useState(-1)
  const worker = useRef<Worker | null>(null),
    timer = useRef<number | undefined>(undefined)
  const picker = useRef<HTMLInputElement>(null),
    source = useRef<HTMLTextAreaElement>(null)
  const multiple = args.multiple || engine === 'duck'
  const limit =
    args.file === 'image'
      ? 8
      : args.file === 'video' || args.file === 'media' || args.file === 'audio'
        ? 48
        : 16
  const editor = useEditor(
    id,
    { text, other, mode, flags: 'g', files },
    (d) => {
      reset()
      write(d.text)
      setOther(d.other)
      choose(d.mode)
      setFiles(d.files)
    },
    source,
    busy,
    args.file ? limit * 1000000 : 0,
    args.file ? (multiple ? 8 : 1) : 0
  )
  const steps = result?.steps
  function stop() {
    clearTimeout(timer.current)
    worker.current?.terminate()
    worker.current = null
    wait(false)
  }
  function reset() {
    editor.epoch.current++
    show(undefined)
    say('')
    move(0)
    select(-1)
    play(false)
  }
  function populate(example: boolean) {
    editor.reset()
    stop()
    reset()
    write(example ? args.example : '')
    setOther(example ? (args.second ?? '') : '')
    choose(args.modes?.[0] ?? '')
    setFiles([])
  }
  function load(list: File[]) {
    reset()
    setFiles([])
    if (!list.length) return
    if (
      list.length > (multiple ? 8 : 1) ||
      list.reduce((s, f) => s + f.size, 0) > limit * 1000000
    ) {
      say('Choose ' + (multiple ? 'up to eight files' : 'one file') + ' within ' + limit + ' MB.')
      return
    }
    if (!editor.accept(list)) return
    setFiles(list)
    if (editor.missing.length) return
    if (engine === 'duck' && id !== 'column-profile' && (!text || text === args.example))
      write('SELECT * FROM t1')
    if (
      !text &&
      (engine !== 'duck' || id === 'column-profile') &&
      id !== 'sqlite' &&
      id !== 'sqlite-schema' &&
      id !== 'archive-tree' &&
      id !== 'archive-extract'
    )
      write(args.example)
    if (!other) setOther(args.second ?? '')
    if (
      id === 'sqlite' ||
      id === 'sqlite-schema' ||
      id === 'archive-tree' ||
      id === 'archive-extract'
    )
      write('')
    if (args.file === 'any') write('')
    if (id === 'unbrotli') write(list[0].name.replace(/\.br$/i, '') || 'restored.bin')
    if (id === 'gzip-open') write(list[0].name.replace(/\.gz$/i, '') || 'restored.bin')
    if (id === 'unzstd') write(list[0].name.replace(/\.(zstd|zst)$/i, '') || 'restored.bin')
  }
  function run() {
    if (editor.missing.length) return
    stop()
    reset()
    if (text.length + other.length > 250000) {
      say('Use at most 250,000 characters.')
      return
    }
    const w = new Worker(workerURL('lab'))
    worker.current = w
    wait(true)
    const fail = (msg: string) => {
      if (worker.current === w) {
        stop()
        say(msg)
      }
    }
    timer.current = window.setTimeout(
      () => fail('Time limit reached. Try a smaller file or save the engine offline first.'),
      ['jq', 'explorer'].includes(engine) ? 10000 : 120000
    )
    w.onerror = () => fail('Engine unavailable. Reconnect or reinstall the offline engine.')
    w.onmessage = ({ data }) => {
      if (worker.current !== w || data.ready) return
      if (data.error) {
        fail(
          !navigator.onLine && /fetch|network|load.*module|import|offline/i.test(data.error)
            ? 'Engine unavailable offline. Reconnect, choose Save engine offline and run again. Your input is still here.'
            : /fetch.*import|import.*module|load.*module/i.test(data.error)
              ? 'The engine could not load. Reload the page while online to get the latest version.'
              : data.error
        )
        return
      }
      show(data)
      stop()
      onSuccess?.()
    }
    w.postMessage({ id, text, other, mode, engine, options: editor.options, files })
  }
  const hide = useEffectEvent(() => populate(false))
  const shortcut = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.key === 'Enter' &&
      (e.ctrlKey || e.metaKey) &&
      !busy &&
      !e.repeat &&
      !e.isComposing &&
      !document.querySelector('[role=dialog]')
    ) {
      e.preventDefault()
      run()
    }
  })
  useEffect(() => {
    const key = (ev: KeyboardEvent) => shortcut(ev)
    const clear = () => hide()
    document.addEventListener('keydown', key)
    window.addEventListener('pagehide', clear)
    return () => {
      document.removeEventListener('keydown', key)
      window.removeEventListener('pagehide', clear)
      clearTimeout(timer.current)
      worker.current?.terminate()
    }
  }, [])
  useEffect(() => {
    if (!playing || !steps) return
    const t = window.setTimeout(() => {
      if (step + 1 < steps.length) move(step + 1)
      else play(false)
    }, 850)
    return () => window.clearTimeout(t)
  }, [playing, steps, step])
  const inputStyle = field + ' text-[16px] font-mono p-3 mt-2 resize-y'
  const short =
    args.file &&
    args.file !== 'data' &&
    args.file !== 'any' &&
    !['sqlite-plan', 'sqlite-query', 'sqlite-explain'].includes(id)
  return (
    <div className="grid gap-4">
      {pack && <OfflinePack pack={pack} engine={engine} />}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-5">
        <form
          noValidate
          className={box + ' flex flex-col gap-4 min-w-0'}
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) run()
          }}
        >
          <div className="flex flex-wrap gap-2 items-center">
            <h2 className={heading + ' mr-auto'}>
              <SquareTerminal className="text-(--mint-9)" />
              Input
            </h2>
            <button type="button" className={chip} disabled={busy} onClick={() => populate(true)}>
              <FlaskConical />
              Use example
            </button>
          </div>
          {args.file && (
            <>
              <input
                className="hidden"
                ref={picker}
                type="file"
                aria-label="Choose local files"
                multiple={multiple}
                accept={accepts[args.file]}
                onChange={(e) => {
                  load(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
              <button
                disabled={busy}
                type="button"
                className="flex items-center gap-3 text-left min-w-0 p-4 rounded-lg bg-(--mint-3) text-(--mint-9) border border-dashed border-(--mint-7)"
                onClick={() => picker.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (!busy) load(Array.from(e.dataTransfer.files))
                }}
              >
                <FolderOpen className="shrink-0" />
                <span className="grid gap-1 min-w-0">
                  <span>Open {multiple ? 'files' : 'file'} or drop here</span>
                  <span className="text-xs text-(--soft) wrap-anywhere">
                    {files.length
                      ? files
                          .map(
                            (f, i) =>
                              (engine === 'duck' ? 't' + (i + 1) + ' · ' : '') +
                              f.name +
                              ' (' +
                              size(f.size) +
                              ')'
                          )
                          .join(' · ')
                      : (accepts[args.file] || 'Any file').replaceAll(',', ', ') +
                        ' · ' +
                        limit +
                        ' MB max'}
                  </span>
                </span>
              </button>
              {!files.length && (
                <p className={muted}>
                  {args.file === 'any' || args.file === 'wasm'
                    ? 'Type below or choose a file.'
                    : 'Without a file, this tool uses a built-in example.'}
                </p>
              )}
            </>
          )}
          {args.modes && (
            <label className="text-sm text-(--soft) flex items-center justify-between gap-2">
              Mode
              <select
                className={field + ' p-2 max-w-56'}
                disabled={busy}
                value={mode}
                onChange={(e) => {
                  reset()
                  choose(e.target.value)
                }}
              >
                {args.modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm text-(--soft)">
            {args.label}
            <textarea
              ref={source}
              spellCheck={false}
              autoComplete="off"
              readOnly={busy}
              className={inputStyle}
              value={text}
              rows={short ? 2 : 7}
              placeholder={args.example}
              onSelect={(e) => {
                const caret = e.currentTarget.selectionStart
                if (result?.nodes && caret === e.currentTarget.selectionEnd)
                  select(result.nodes.findLastIndex((n) => n.start <= caret && caret < n.end))
              }}
              onChange={(e) => {
                reset()
                write(e.target.value)
                if (args.file === 'any' || args.file === 'wasm') setFiles([])
              }}
            />
          </label>
          {id === 'qr-wifi' ? (
            <Secret
              key={editor.revision}
              label={args.other ?? 'Secret'}
              busy={busy}
              value={other}
              change={(v) => {
                reset()
                setOther(v)
              }}
            />
          ) : (
            args.other && (
              <label className="text-sm text-(--soft)">
                {args.other}
                <textarea
                  className={inputStyle}
                  rows={2}
                  spellCheck={false}
                  autoComplete="off"
                  readOnly={busy}
                  value={other}
                  placeholder={args.second}
                  onChange={(e) => {
                    reset()
                    setOther(e.target.value)
                  }}
                />
              </label>
            )
          )}

          {args.note && <p className={muted}>{args.note}</p>}
          {engine === 'postgres' && (
            <p className={muted}>
              Practice table · scores(student, topic, points, meta JSONB). Each query starts with
              fresh sample rows.
            </p>
          )}
          {engine === 'video' && args.file === 'video' && (
            <p className={muted}>
              Short clips only. Outputs are silent. A test animation is included.
            </p>
          )}
          <div className="flex flex-wrap gap-2 mt-2">
            <button type="submit" className={action + ' min-h-11'} disabled={busy}>
              <Play />
              {args.button}
            </button>
            {busy && (
              <button
                type="button"
                className={chip}
                onClick={() => {
                  stop()
                  say('Stopped.')
                }}
              >
                <Square />
                Stop
              </button>
            )}
            <button type="button" className={chip} onClick={() => populate(false)}>
              <Trash2 />
              Clear
            </button>
          </div>
          <Panel e={editor} />
        </form>
        <section className={box + ' min-w-0 min-h-64 flex flex-col gap-4'}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={heading}>
              <FileOutput className="text-(--violet-11)" />
              Output
            </h2>
            {result && (
              <button
                type="button"
                className={chip}
                onClick={() =>
                  navigator.clipboard.writeText(result.value).then(
                    () => say('Copied.'),
                    () => say('Select and copy the result manually.')
                  )
                }
              >
                <Copy />
                Copy
              </button>
            )}
          </div>
          <span role="status" className="sr-only">
            {busy ? 'Processing locally…' : result ? 'Output ready.' : ''}
          </span>
          {message && (
            <p role={message === 'Copied.' ? 'status' : 'alert'} className="wrap-anywhere text-sm">
              {message}
            </p>
          )}
          {!result && !message && (
            <div role="status" className="text-center m-auto p-6 text-(--soft)">
              <p>{busy ? 'Loading and processing locally…' : 'Results appear here'}</p>
              <p className={muted}>
                {busy
                  ? 'First use downloads the engine. You can stop at any time.'
                  : 'Choose Use example to try it with sample data.'}
              </p>
            </div>
          )}
          {result && (
            <>
              {result.sqlite && <SqliteReport e={editor} data={result.sqlite} />}
              <Results
                e={editor}
                value={result.value}
                downloads={result.downloads}
                table={result.sqlite}
              />
              {result.summary && <p className={muted}>{result.summary}</p>}
              {!!steps?.length && (
                <div className="space-y-3">
                  <div className="flex gap-2 items-center flex-wrap">
                    <button
                      className={chip}
                      type="button"
                      aria-label="Previous step"
                      disabled={!step}
                      onClick={() => move(step - 1)}
                    >
                      <ArrowLeft />
                    </button>
                    <button
                      type="button"
                      className={chip}
                      onClick={() => {
                        if (step === steps.length - 1) move(0)
                        play(!playing)
                      }}
                    >
                      {playing ? 'Pause' : 'Play steps'}
                    </button>
                    <button
                      type="button"
                      className={chip}
                      aria-label="Next step"
                      disabled={step === steps.length - 1}
                      onClick={() => move(step + 1)}
                    >
                      <ArrowRight />
                    </button>
                    <span>Visit {steps[step]}</span>
                  </div>
                  <input
                    aria-label="Traversal step"
                    className="w-full"
                    type="range"
                    min="0"
                    max={steps.length - 1}
                    value={step}
                    onChange={(e) => move(Number(e.target.value))}
                  />
                </div>
              )}
              <div className="grid gap-2 max-h-[56dvh] overflow-y-auto">
                {result.downloads?.map((item, i) => (
                  <Artifact key={item.name + String(i)} item={item} step={steps?.[step]} />
                ))}
              </div>
              {result.nodes?.length ? (
                <div data-output="" className="overflow-auto max-h-[52dvh]">
                  {result.nodes.map((n, i) => (
                    <button
                      type="button"
                      className="block font-mono text-left text-sm px-2 py-1 w-full whitespace-pre rounded-md hover:bg-(--slate-3) aria-pressed:bg-(--mint-3) aria-pressed:text-(--mint-9)"
                      key={String(i) + n.start}
                      aria-pressed={active === i}
                      onClick={() => {
                        select(i)
                        source.current?.focus()
                        source.current?.setSelectionRange(n.start, n.end)
                      }}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
              ) : (
                <pre
                  data-output=""
                  className="text-sm whitespace-pre-wrap wrap-anywhere font-mono max-h-[50dvh] overflow-auto"
                >
                  {result.value}
                </pre>
              )}
            </>
          )}
        </section>
      </div>
      <p className={muted}>
        Files stay in this tab unless you explicitly save them. Press Ctrl or ⌘ + Enter to run.
      </p>
    </div>
  )
}
