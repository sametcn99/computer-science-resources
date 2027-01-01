import { workerURL } from './worker-url'
import { useState, useRef, useEffect, useEffectEvent, useMemo } from 'react'
import {
  ArrowDownToLine,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  PackageOpen,
  Square,
  X
} from 'lucide-react'
import { box, heading, muted, chip, action, small } from '../start/ui'
import { OfflinePack, useEnginePack } from './laboratory'
import { config } from './config'
import type { ToolEvents } from './workbench'
import { useEditor, Toolbar } from './editors/session'
import { Designer, Outputs } from './favicon-editor'
import {
  type Art,
  type Picture,
  marks,
  artwork,
  initial,
  loadPicture,
  pixels,
  svgUrl
} from './favicon-art'
import { type Face, type Plan, defaults, manifest, plan, presets } from './favicon-package'

type FileItem = { blob: Blob; name: string }
const args = config['favicon-pack']
function useImage(text: string) {
  const [url, set] = useState('')
  useEffect(() => {
    const url = svgUrl(text)
    set(url)
    return () => URL.revokeObjectURL(url)
  }, [text])
  return url || undefined
}
function Preview({ name, images }: { name: string; images: Record<Face, string> }) {
  const web = useImage(images.web),
    app = useImage(images.app),
    mask = useImage(images.mask)
  const [safe, toggle] = useState(true)
  return (
    <section className={box + ' grid gap-4'}>
      <div className="flex gap-2 flex-wrap justify-between items-center">
        <h2 className={heading}>
          <Eye className="text-(--mint-11)" />
          Live preview
        </h2>
        <label className={muted + ' flex items-center gap-2 cursor-pointer min-h-9'}>
          <input
            className="accent-(--mint-9) size-4 m-0"
            type="checkbox"
            checked={safe}
            onChange={(e) => toggle(e.target.checked)}
          />
          Safe zone
        </label>
      </div>
      <div className="grid grid-cols-3 gap-2 py-5 sm:py-7 rounded-xl bg-(--slate-1) [background-image:radial-gradient(var(--slate-5)_1px,transparent_1px)] bg-size-[14px_14px]">
        {[
          [web, 'Browser'],
          [app, 'Home screen'],
          [mask, 'Maskable']
        ].map(([src, label]) => (
          <div key={label} className="grid gap-3 place-items-center">
            <div className="relative w-[min(88px,17vw)] aspect-square">
              {/* biome-ignore lint/performance/noImgElement: These previews use short-lived local object URLs. */}
              <img
                src={src}
                width={88}
                height={88}
                alt={label + ' preview'}
                className={
                  'block w-full h-full ' +
                  (label === 'Home screen'
                    ? 'rounded-[23%]'
                    : label === 'Maskable'
                      ? 'rounded-full'
                      : '')
                }
              />
              {label === 'Maskable' && safe && (
                <span className="absolute inset-[10%] rounded-full border border-dashed border-white outline outline-black/45" />
              )}
            </div>
            <span className="text-xs text-center text-(--soft) font-medium bg-(--slate-1) px-1">
              {label}
            </span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        {[false, true].map((dark) => (
          <div
            key={String(dark)}
            className={
              'min-w-0 pt-2 px-2 rounded-lg ' +
              (dark ? 'bg-[#101216] text-[#e3e5e8]' : 'bg-[#cdd2da] text-[#1d2127]')
            }
          >
            <div
              className={
                'rounded-t-lg min-w-0 flex items-center gap-2 px-2 sm:px-3 py-2.5 ' +
                (dark ? 'bg-[#30343c]' : 'bg-white')
              }
            >
              {/* biome-ignore lint/performance/noImgElement: These previews use short-lived local object URLs. */}
              <img alt="" className="shrink-0" width="16" height="16" src={web} />
              <span className="truncate">{name || 'Your app'}</span>
              <X className="ml-auto size-3!" />
            </div>
            <div className={'h-1 -mx-2 rounded-b-lg ' + (dark ? 'bg-[#30343c]' : 'bg-white')} />
          </div>
        ))}
      </div>
    </section>
  )
}
function Install({ pack }: { pack: Plan }) {
  const snippets: Record<string, string> = { HTML: pack.html, 'Next.js': pack.next }
  if (pack.installation[manifest]) snippets.Manifest = pack.installation[manifest]
  const [tab, select] = useState('HTML')
  const active = tab in snippets ? tab : 'HTML'
  const [message, say] = useState('')
  const code = snippets[active]
  useEffect(() => {
    if (!message) return
    const timeout = window.setTimeout(() => say(''), 2000)
    return () => clearTimeout(timeout)
  }, [message])
  return (
    <section className={box + ' grid gap-3'}>
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <h2 className={heading}>
          <Code2 className="text-(--mint-11)" />
          Installation
        </h2>
        <button
          type="button"
          className={chip}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              say('Copied')
            } catch {
              say('Select the code to copy it manually.')
            }
          }}
        >
          {message === 'Copied' ? <Check /> : <Copy />}
          {message === 'Copied' ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <div className="flex gap-2 flex-wrap">
        {Object.keys(snippets).map((k) => (
          <button
            key={k}
            className={chip}
            type="button"
            aria-pressed={active === k}
            onClick={() => {
              select(k)
              say('')
            }}
          >
            {k}
          </button>
        ))}
      </div>
      <p className={muted + ' wrap-anywhere'}>
        {active === 'Next.js'
          ? 'Put your assets in public' +
            pack.dir +
            ' and merge these exports into your root layout. Check for existing file-based icons.'
          : active === 'Manifest'
            ? 'Serve site.webmanifest alongside the selected app icons in ' + pack.dir + '.'
            : 'Place the icons' +
              (snippets.Manifest ? ' and manifest' : '') +
              ' in ' +
              pack.dir +
              ' and paste these tags into <head>.'}
      </p>
      {message && (
        <span role="status" className={message === 'Copied' ? 'sr-only' : muted}>
          {message}
        </span>
      )}
      <pre className="min-w-0 max-h-52 overflow-auto whitespace-pre-wrap wrap-anywhere m-0 p-4 rounded-xl font-mono text-[13px] leading-relaxed bg-(--slate-1) text-(--mint-11) select-all">
        {code}
      </pre>
    </section>
  )
}
function DownloadLink({ item, primary = false }: { item: FileItem; primary?: boolean }) {
  const [url, set] = useState('')
  useEffect(() => {
    const link = URL.createObjectURL(item.blob)
    set(link)
    return () => URL.revokeObjectURL(link)
  }, [item])
  if (!url) return null
  const n = item.blob.size
  return (
    <a
      href={url}
      download={item.name}
      className={
        primary ? action + ' w-full min-h-12!' : small + ' flex justify-start! gap-2 min-w-0'
      }
    >
      {primary ? <Download /> : <ArrowDownToLine className="shrink-0 size-4!" />}
      <span className="min-w-0 wrap-anywhere">{primary ? 'Download ZIP' : item.name}</span>
      <span
        className={'text-xs tabular-nums whitespace-nowrap ' + (primary ? 'opacity-80' : 'ml-auto')}
      >
        {n > 1e6
          ? (n / 1e6).toFixed(2) + ' MB'
          : n > 999
            ? (n / 1000).toFixed(1) + ' kB'
            : n + ' B'}
      </span>
    </a>
  )
}

export default function Favicon({ ready, onSuccess }: ToolEvents) {
  const engine = useEnginePack('favicon', ready)
  const [art, design] = useState(initial),
    [name, rename] = useState(args.example)
  const [picture, show] = useState<Picture>(),
    [reading, read] = useState(false),
    [error, warn] = useState('')
  const [options, choose] = useState(defaults)
  const [busy, wait] = useState(false),
    [message, say] = useState(''),
    [files, save] = useState<FileItem[]>()
  const worker = useRef<Worker | null>(null),
    timer = useRef<number | undefined>(undefined)
  const sequence = useRef(0)
  const previewName = art.source === 'Text' && !art.text ? name : ''
  const images = useMemo(
    () => ({
      web: artwork(art, previewName, 'web', picture),
      app: artwork(art, previewName, 'app', picture),
      mask: artwork(art, previewName, 'mask', picture)
    }),
    [art, previewName, picture]
  )
  let pack: Plan | undefined,
    problem = ''
  try {
    pack = plan(options, name, art.from)
  } catch (e) {
    problem = e instanceof Error ? e.message : 'Check the output settings.'
  }
  if (art.source === 'Image' && !picture)
    problem = reading ? 'Reading your image…' : 'Choose an image or switch to text or a symbol.'
  function stop() {
    worker.current?.terminate()
    worker.current = null
    clearTimeout(timer.current)
    wait(false)
  }
  function invalidate() {
    editor.epoch.current++
    stop()
    save(undefined)
    say('')
  }
  const [original, remember] = useState<File>()
  const unused = useRef<HTMLTextAreaElement>(null)
  const editor = useEditor(
    'favicon-pack',
    {
      text: name,
      other: art.text,
      mode: '',
      flags: 'g',
      files: art.source === 'Image' && original ? [original] : []
    },
    (d) => {
      const o = d.options
      const color = (x: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(x) ? x : fallback)
      const selected = o.selected?.split(',').filter((f) => presets.All.includes(f))
      invalidate()
      design({
        ...initial,
        text: d.other,
        source:
          d.files.length || o.source === 'Image'
            ? 'Image'
            : o.source === 'Symbol'
              ? 'Symbol'
              : o.source === 'Text'
                ? 'Text'
                : art.source,
        mark: Object.hasOwn(marks, o.mark) ? (o.mark as Art['mark']) : initial.mark,
        fill: o.fill === 'Solid' || o.fill === 'Transparent' ? o.fill : initial.fill,
        fit: o.fit === 'Cover' ? 'Cover' : 'Contain',
        from: color(o.from, initial.from),
        to: color(o.to, initial.to),
        ink: color(o.ink, initial.ink),
        font: o.font === 'serif' || o.font === 'monospace' ? o.font : initial.font,
        radius: Math.min(50, Math.max(0, Number(o.radius ?? initial.radius) || 0)),
        padding: Math.min(45, Math.max(0, Number(o.padding ?? initial.padding) || 0))
      })
      choose({
        ...defaults,
        selected: selected ?? defaults.selected,
        theme: color(o.theme, defaults.theme),
        custom: o.custom ?? '',
        path: o.path ?? '/',
        start: o.start ?? '/',
        short: o.short ?? '',
        display: ['standalone', 'fullscreen', 'minimal-ui', 'browser'].includes(o.display)
          ? o.display
          : defaults.display
      })
      rename(d.text)
      if (d.files[0]) void load(d.files[0], true)
      else if (o.source) {
        remember(undefined)
        show(undefined)
      }
    },
    unused,
    busy || reading,
    8000000,
    1,
    {
      source: art.source,
      mark: art.mark,
      fill: art.fill,
      font: art.font,
      from: art.from,
      to: art.to,
      ink: art.ink,
      fit: art.fit,
      padding: String(art.padding),
      radius: String(art.radius),
      ...options,
      selected: options.selected.join(',')
    }
  )
  function reset(example: boolean) {
    editor.reset()
    remember(undefined)
    invalidate()
    sequence.current++
    read(false)
    show(undefined)
    warn('')
    design(initial)
    rename(example ? args.example : '')
    choose(defaults)
  }
  function edit(patch: Partial<Art>) {
    invalidate()
    if (patch.source && patch.source !== art.source) {
      sequence.current++
      read(false)
      warn('')
    }
    design({ ...art, ...patch })
  }
  async function load(file?: File, restoring = false) {
    if (file && !restoring && !editor.accept([file])) return
    remember(undefined)
    invalidate()
    const ticket = ++sequence.current
    read(!!file)
    warn('')
    show(undefined)
    if (!file) return
    try {
      const image = await loadPicture(file)
      if (ticket === sequence.current) {
        show(image)
        remember(file)
      }
    } catch (e) {
      if (ticket === sequence.current)
        warn(
          e instanceof Error && !(e instanceof DOMException)
            ? e.message
            : 'Could not decode this image. Try a different file.'
        )
    } finally {
      if (ticket === sequence.current) read(false)
    }
  }
  async function run() {
    if (busy || problem || !pack || editor.missing.length) return
    invalidate()
    const w = new Worker(workerURL('lab'))
    worker.current = w
    wait(true)
    const fail = (text: string) => {
      if (worker.current !== w) return
      stop()
      say(text)
    }
    timer.current = window.setTimeout(
      () => fail('Generation timed out. Try a smaller image.'),
      30000
    )
    w.onerror = () => fail('Could not load the generator. Reconnect or save the engine offline.')
    w.onmessage = ({ data }) => {
      if (worker.current !== w || data.ready) return
      if (data.error) {
        fail(data.error)
        return
      }
      save(data.downloads)
      stop()
      onSuccess?.()
    }
    const faces = new Set(pack.raster.map((r) => r.face))
    if (pack.ico) faces.add('web')
    const bitmaps: Partial<Record<Face, ImageBitmap>> = {}
    try {
      for (const face of faces) {
        bitmaps[face] = await pixels(images[face])
        if (worker.current !== w) return
      }
      w.postMessage(
        {
          engine: 'favicon',
          id: 'favicon-pack',
          pack,
          source: pack.svg ? images.web : undefined,
          images: bitmaps
        },
        Object.values(bitmaps)
      )
    } catch {
      fail('Could not render this design. Try a simpler image or use a built-in symbol.')
    } finally {
      for (const bitmap of Object.values(bitmaps)) bitmap.close()
    }
  }
  const shortcut = useEffectEvent((e: KeyboardEvent) => {
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key === 'Enter' &&
      !e.isComposing &&
      !e.repeat &&
      !document.querySelector('[role=dialog]')
    ) {
      e.preventDefault()
      void run()
    }
  })
  const forget = useEffectEvent(() => reset(false))
  useEffect(() => {
    const key = (e: KeyboardEvent) => shortcut(e),
      hide = () => forget()
    document.addEventListener('keydown', key)
    window.addEventListener('pagehide', hide)
    return () => {
      document.removeEventListener('keydown', key)
      window.removeEventListener('pagehide', hide)
      sequence.current++
      clearTimeout(timer.current)
      worker.current?.terminate()
      worker.current = null
    }
  }, [])
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-x-3 gap-y-2 flex-wrap">
        {engine && <OfflinePack engine="favicon" pack={engine} />}
        <nav
          aria-label="Favicon editor"
          className="flex flex-wrap items-center gap-1 max-sm:w-full max-sm:justify-between text-(--mint-11)"
        >
          <a className={small} href="#icon-art">
            Artwork
          </a>
          <a className={small} href="#icon-files">
            Output files
          </a>
          <a className={small} href="#icon-export">
            Export
          </a>
        </nav>
      </div>
      <div className="grid grid-cols-1 gap-5 min-[940px]:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] items-start">
        <div className="grid gap-5 min-w-0">
          <div data-editor="favicon-pack" className="grid gap-2">
            <Toolbar e={editor} />
            {art.source === 'Text' && (art.padding > 28 || art.ink === art.from) && (
              <p className={muted}>
                At 16 px this mark may be hard to read. Try less padding or a stronger foreground
                color.
              </p>
            )}
            {options.selected.includes(manifest) &&
              !options.selected.some((f) => f.startsWith('android-chrome')) && (
                <button
                  type="button"
                  className={chip}
                  onClick={() => {
                    invalidate()
                    choose({
                      ...options,
                      selected: [...new Set([...options.selected, ...presets.PWA])]
                    })
                  }}
                >
                  Add missing app icons
                </button>
              )}
          </div>
          <Designer
            art={art}
            edit={edit}
            name={name}
            rename={(v) => {
              invalidate()
              rename(v)
            }}
            picture={picture}
            load={load}
            reset={reset}
            error={error}
            reading={reading}
          />
          <Outputs
            o={options}
            pack={pack}
            edit={(patch) => {
              invalidate()
              choose({ ...options, ...patch })
            }}
          />
        </div>
        <div className="contents min-[940px]:grid min-w-0 gap-5 min-[940px]:sticky top-4">
          <div className="order-first min-w-0">
            <Preview name={name} images={images} />
          </div>
          <section id="icon-export" className={box + ' grid gap-3'}>
            <div className="flex items-center gap-2 flex-wrap justify-between">
              <h2 className={heading}>
                <PackageOpen className="text-(--mint-11)" />
                Export
              </h2>
              {pack && (
                <span className={muted + ' tabular-nums'}>
                  {pack.count} {pack.count === 1 ? 'file' : 'files'} · ZIP
                </span>
              )}
            </div>
            {problem && (
              <p className={muted} role="status">
                {problem}
              </p>
            )}
            {pack?.warnings.map((s) => (
              <p key={s} className={muted}>
                {s}
              </p>
            ))}
            {message && (
              <p role="alert" className="text-(--amber-11) text-sm wrap-anywhere">
                {message}
              </p>
            )}
            {files ? (
              <div data-output="" className="grid gap-2 min-w-0">
                <DownloadLink item={files[0]} primary />
                <p className="sr-only" role="status">
                  Your package is ready.
                </p>
                <details open>
                  <summary className="text-sm text-(--soft) cursor-pointer py-2">
                    Download individual files
                  </summary>
                  <div className="max-h-56 overflow-auto grid divide-y divide-(--line)">
                    {files.slice(1).map((f) => (
                      <DownloadLink item={f} key={f.name} />
                    ))}
                  </div>
                </details>
              </div>
            ) : (
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={!!problem || busy}
                  className={action + ' flex-1 min-h-12!'}
                  onClick={() => void run()}
                >
                  <Download />
                  {busy ? 'Generating…' : args.button}
                </button>
                {busy && (
                  <button type="button" className={chip} onClick={stop}>
                    <Square />
                    Stop
                  </button>
                )}
              </div>
            )}
          </section>
          {pack && <Install pack={pack} />}
        </div>
      </div>
    </div>
  )
}
