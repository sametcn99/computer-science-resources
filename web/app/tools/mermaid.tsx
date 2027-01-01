'use client'
import { useEffect, useRef, useState, useMemo, useEffectEvent } from 'react'
import {
  Code2,
  MonitorPlay,
  FlaskConical,
  FolderOpen,
  Download,
  Copy,
  Scan,
  Minus,
  Plus,
  Play,
  Square,
  Image as Picture
} from 'lucide-react'
import { box, heading, chip, muted, action, field, small } from '../start/ui'
import { config } from './config'
import type { ToolEvents } from './workbench'
import { OfflinePack, useEnginePack } from './laboratory'
import { defaults, base64, snapshot, embed, viewerURL, type Settings } from './mermaid-embed'
import Presentation from './mermaid-presentation'
import { download, png, renderDiagram } from './mermaid-render'

type Tool = 'mermaid' | 'mermaid-iframe' | 'mermaid-presentation'
const samples = [
  ['Flowchart', config.mermaid.example],
  ['Sequence', config['mermaid-iframe'].example],
  [
    'State',
    'stateDiagram-v2\n  [*] --> Queued\n  Queued --> Running\n  Running --> Done\n  Running --> Queued: Retry\n  Done --> [*]'
  ],
  [
    'Class',
    'classDiagram\n  class Repository {\n    +String name\n    +commit()\n  }\n  Repository "1" --> "*" Branch'
  ],
  [
    'ER diagram',
    'erDiagram\n  DEVELOPER ||--o{ COMMIT : creates\n  REPOSITORY ||--o{ COMMIT : stores'
  ],
  ['Pie', 'pie title Build time\n  "Compile" : 54\n  "Tests" : 32\n  "Publish" : 14']
]
function diagramSource(text: string) {
  return text
    .trim()
    .replace(/^```mermaid\s*\n([\s\S]*?)\n```$/i, '$1')
    .trim()
}
import { Toolbar, useEditor } from './editors/session'
const themes = ['default', 'dark', 'forest', 'neutral']
const control = field + ' mt-1 text-sm!'
const caption = 'block text-sm text-(--soft) min-w-0'
export default function Mermaid({ id, ready, onSuccess }: { id: Tool } & ToolEvents) {
  const framed = id === 'mermaid-iframe'
  const presenter = id === 'mermaid-presentation'
  const [presenting, present] = useState(false)
  const [includeButton, include] = useState(true)
  const [popoverId] = useState(() =>
    typeof window === 'undefined' ? '' : 'mermaid-' + crypto.randomUUID()
  )
  const rendered = useEffectEvent(() => onSuccess?.())
  const openAfterRender = useRef(false)
  const args = config[id]
  const pack = useEnginePack('mermaid', ready)
  const [text, write] = useState('')
  const [theme, setTheme] = useState(framed ? 'default' : 'dark')
  const [settings, setSettings] = useState(defaults)
  const [hosted, host] = useState(false)
  const [live, automatic] = useState(true)
  const [request, submit] = useState(0)
  const [svg, show] = useState('')
  const [error, say] = useState('')
  const [busy, wait] = useState(false)
  const [zoom, scale] = useState(1)
  const [notice, report] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const job = useRef<AbortController | null>(null)
  const last = useRef(0)
  const source = diagramSource(text)
  const image = useMemo(
    () => (svg ? 'data:image/svg+xml;base64,' + base64(new TextEncoder().encode(svg)) : ''),
    [svg]
  )
  const doc = useMemo(
    () => (framed && image ? snapshot(settings, image) : ''),
    [framed, image, settings]
  )
  const url = useMemo(
    () => (hosted && image ? viewerURL(source, settings) : ''),
    [hosted, image, source, settings]
  )
  const markup = useMemo(
    () =>
      doc
        ? embed(
            settings,
            hosted ? url : doc,
            hosted,
            includeButton ? { image, id: popoverId } : undefined
          )
        : '',
    [settings, hosted, url, doc, image, includeButton, popoverId]
  )
  const background = framed ? settings.background : theme === 'dark' ? '#17191d' : '#ffffff'
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    report('')
    setSettings((s) => ({ ...s, [key]: value }))
  }
  function startPresentation() {
    if (image) present(true)
    else if (source) {
      openAfterRender.current = true
      submit((n) => n + 1)
    }
  }
  function edit(value: string) {
    editor.epoch.current++
    openAfterRender.current = false
    if (value === text && value) {
      submit((n) => n + 1)
      return
    }
    job.current?.abort()
    show('')
    report('')
    say('')
    scale(1)
    write(value)
    wait(false)
  }
  const sourceElement = useRef<HTMLTextAreaElement>(null)
  const editor = useEditor(
    id,
    { text, mode: '', other: '', flags: 'g', files: [] },
    (d) => {
      edit(d.text)
      if (themes.includes(d.options.theme)) setTheme(d.options.theme)
    },
    sourceElement,
    busy,
    0,
    0,
    { theme }
  )
  function clear() {
    editor.reset()
    edit('')
    present(false)
    include(true)
    setSettings(defaults)
    setTheme(framed ? 'default' : 'dark')
    host(false)
    if (picker.current) picker.current.value = ''
  }
  const hide = useEffectEvent(clear)
  useEffect(() => {
    const onHide = () => hide()
    function keyboard(e: KeyboardEvent) {
      if (
        e.key === 'Enter' &&
        (e.ctrlKey || e.metaKey) &&
        !e.isComposing &&
        !e.repeat &&
        !document.querySelector('dialog[open], [role=dialog]')
      ) {
        e.preventDefault()
        submit((n) => n + 1)
      }
    }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('keydown', keyboard)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('keydown', keyboard)
    }
  }, [])
  useEffect(() => {
    const source = diagramSource(text)
    const manual = last.current !== request
    if (!source) {
      if (manual) say('Add a diagram or choose an example.')
      last.current = request
      return
    }
    if (!pack || (!manual && !live)) return
    const abort = new AbortController()
    job.current = abort
    const timer = window.setTimeout(
      async () => {
        last.current = request
        wait(true)
        say('')
        try {
          if (source.length > 32000) throw Error('Use at most 32,000 characters.')
          const result = await renderDiagram(pack, source, theme, abort.signal, surface.current!)
          if (!abort.signal.aborted) {
            show(result)
            rendered()
            if (openAfterRender.current) present(true)
          }
        } catch (e) {
          if (!abort.signal.aborted) {
            show('')
            say(e instanceof Error ? e.message : 'Check the Mermaid syntax.')
          }
        } finally {
          if (!abort.signal.aborted) {
            openAfterRender.current = false
            wait(false)
          }
        }
      },
      manual ? 0 : 520
    )
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [request, text, theme, pack, live])
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      report('Copied.')
    } catch {
      report('Clipboard unavailable. Select the output and copy it manually.')
    }
  }
  function stop() {
    openAfterRender.current = false
    job.current?.abort()
    wait(false)
    say('Rendering stopped.')
  }
  function changeTheme(value: string) {
    if (value === theme) return
    openAfterRender.current = false
    job.current?.abort()
    wait(false)
    show('')
    say('')
    if (framed && (settings.background === '#ffffff' || settings.background === '#17191d'))
      update('background', value === 'dark' ? '#17191d' : '#ffffff')
    setTheme(value)
  }
  function mode(remote: boolean) {
    if (remote) changeTheme('default')
    host(remote)
    report('')
  }
  const zoomError = hosted && settings.initialZoom < settings.minZoom
  const sizeError =
    (!settings.responsive &&
      (!Number.isInteger(settings.width) || settings.width < 160 || settings.width > 4096)) ||
    !Number.isInteger(settings.height) ||
    settings.height < 100 ||
    settings.height > 4096
  const invalid = zoomError || sizeError || !settings.title.trim()
  function dimension(key: 'width' | 'height') {
    return (
      <label className={caption}>
        {key === 'width' ? 'Width' : 'Height'} (px)
        <input
          type="number"
          className={control}
          min={key === 'width' ? 160 : 100}
          max={4096}
          disabled={key === 'width' && settings.responsive}
          value={settings[key] || ''}
          onChange={(e) => update(key, Number(e.target.value))}
        />
      </label>
    )
  }
  return (
    <div className="space-y-4">
      {presenting && image && (
        <Presentation
          image={image}
          background={background}
          title={settings.title}
          exit={() => present(false)}
        />
      )}
      <div
        ref={surface}
        aria-hidden="true"
        className="fixed top-0 left-0 size-0 overflow-hidden invisible pointer-events-none"
      />
      <div className="grid gap-5 items-start min-[951px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className={box + ' space-y-4'}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={heading + ' mr-auto'}>
              <Code2 className="text-(--mint-9)" />
              Source
            </h2>
            <button type="button" className={small} onClick={() => picker.current?.click()}>
              <FolderOpen />
              Open .mmd
            </button>
            <input
              ref={picker}
              hidden
              type="file"
              accept=".mmd,.mermaid,.txt,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                if (file.size > 128000) {
                  edit('')
                  say('Choose a file up to 128 kB.')
                  return
                }
                try {
                  edit(await file.text())
                } catch {
                  say('Could not read that file.')
                }
              }}
            />
            <button className={chip} type="button" onClick={clear}>
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={chip} onClick={() => edit(args.example)}>
              <FlaskConical />
              Use example
            </button>
            <select
              className={field + ' flex-1 min-w-32 text-sm!'}
              aria-label="Choose diagram example"
              value=""
              onChange={(e) => edit(e.target.value)}
            >
              <option value="" disabled>
                Examples
              </option>
              {samples.map(([name, code]) => (
                <option key={name} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <Toolbar e={editor} />
          <div className="flex gap-1 flex-wrap" data-editor={id}>
            {text
              .split('\n')
              .slice(0, 100)
              .map((line, i) => ({ line, i }))
              .filter((x) =>
                /^(?:flowchart|sequenceDiagram|classDiagram|subgraph|participant|stateDiagram|section)/.test(
                  x.line.trim()
                )
              )
              .map(({ line, i }) => (
                <button
                  key={line + String(i)}
                  type="button"
                  className={chip}
                  onClick={() => {
                    const pos = text.split('\n').slice(0, i).join('\n').length + (i ? 1 : 0)
                    editor.select(pos, pos + line.length)
                  }}
                >
                  {line.trim().slice(0, 35)}
                </button>
              ))}
          </div>
          <textarea
            ref={sourceElement}
            aria-label={args.label}
            value={text}
            placeholder={args.example}
            spellCheck={false}
            autoComplete="off"
            className={field + ' resize-y p-4 text-[15px]! font-mono leading-relaxed min-h-48'}
            rows={framed ? 8 : 13}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="flex gap-3 flex-wrap items-center">
            <label className="flex gap-2 items-center text-sm">
              <input
                type="checkbox"
                checked={live}
                onChange={(e) => {
                  automatic(e.target.checked)
                  wait(false)
                }}
              />
              Live preview
            </label>
            <span className={muted + ' ml-auto tabular-nums'}>
              {text.length.toLocaleString('en-US')} / 32,000
            </span>
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <select
              className={field + ' flex-1 min-w-32 capitalize text-sm!'}
              aria-label="Diagram theme"
              value={theme}
              disabled={hosted}
              onChange={(e) => changeTheme(e.target.value)}
            >
              {themes.map((t) => (
                <option key={t} value={t}>
                  {t[0].toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
            <button type="button" className={action} onClick={() => submit((n) => n + 1)}>
              <Play />
              {args.button}
            </button>
            {busy && (
              <button type="button" className={chip} onClick={stop}>
                <Square />
                Stop
              </button>
            )}
          </div>
          {presenter && (
            <p className={muted}>
              Drag to pan. Scroll or pinch to zoom. Use the arrow keys to move, 0 to fit, F for
              fullscreen and Esc to return.
            </p>
          )}
          {framed && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={includeButton}
                  onChange={(e) => {
                    include(e.target.checked)
                    report('')
                  }}
                />
                Include presentation button in exported HTML
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={chip}
                  aria-pressed={!hosted}
                  onClick={() => mode(false)}
                >
                  Portable snapshot
                </button>
                <button
                  type="button"
                  className={chip}
                  aria-pressed={hosted}
                  onClick={() => mode(true)}
                >
                  Mermaid Viewer
                </button>
              </div>
              <p className={muted}>
                {hosted
                  ? 'The preview stays local. Opening the exported URL or loading its iframe sends recoverable source to mermaid.sametcc.me. Use public diagrams only.'
                  : 'A self-contained, script-free iframe. The SVG travels with the HTML.'}
              </p>
              <label className={caption}>
                Accessible title
                <input
                  className={control}
                  value={settings.title}
                  maxLength={160}
                  onChange={(e) => update('title', e.target.value)}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {dimension('width')}
                {dimension('height')}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={settings.responsive}
                    onChange={(e) => update('responsive', e.target.checked)}
                  />
                  Full width
                </label>
                <label className="flex gap-2 items-center">
                  Background
                  <input
                    type="color"
                    value={settings.background}
                    onChange={(e) => update('background', e.target.value)}
                  />
                </label>
              </div>
              {hosted && (
                <>
                  <div className="flex flex-wrap gap-4 text-sm">
                    {(
                      [
                        ['enableZoom', 'Zoom'],
                        ['enablePan', 'Pan'],
                        ['enablePinch', 'Pinch']
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex gap-2 items-center">
                        <input
                          type="checkbox"
                          checked={settings[key]}
                          onChange={(e) => update(key, e.target.checked)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {(['initialZoom', 'minZoom'] as const).map((k) => (
                    <label key={k} className={caption}>
                      {k === 'initialZoom' ? 'Initial zoom' : 'Minimum zoom'} ·{' '}
                      {Math.round(settings[k] * 100)}%
                      <input
                        className="block w-full"
                        type="range"
                        value={settings[k]}
                        min={0.05}
                        max={k === 'initialZoom' ? 4 : 2}
                        step={0.05}
                        onChange={(e) => update(k, Number(e.target.value))}
                      />
                    </label>
                  ))}
                </>
              )}
              {invalid && (
                <p role="alert">
                  {zoomError
                    ? 'Initial zoom must be at least minimum zoom.'
                    : sizeError
                      ? 'Use a width of 160–4096 and height of 100–4096 whole pixels.'
                      : 'Give the frame an accessible title.'}
                </p>
              )}
            </div>
          )}
          {pack ? (
            <OfflinePack pack={pack} engine="mermaid" />
          ) : (
            <p className={muted}>Loading engine details…</p>
          )}
        </section>
        <section className={box + ' space-y-4'}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={heading + ' mr-auto'}>
              <Picture className="text-(--mint-9)" />
              {framed ? 'Iframe preview' : presenter ? 'Presentation preview' : 'Diagram'}
            </h2>
            {busy && (
              <span role="status" className={muted}>
                Rendering…
              </span>
            )}
            {(framed || presenter) && (
              <button
                type="button"
                className={action}
                disabled={!source}
                onClick={startPresentation}
              >
                <MonitorPlay />
                {framed ? 'Open in presentation mode' : 'Start presentation'}
              </button>
            )}
            {!framed && !presenter && (
              <>
                <button
                  type="button"
                  className={chip}
                  disabled={!image || zoom <= 0.5}
                  aria-label="Zoom out"
                  onClick={() => scale(zoom - 0.25)}
                >
                  <Minus />
                </button>
                <button
                  type="button"
                  className={chip}
                  disabled={!image}
                  aria-label="Fit diagram"
                  onClick={() => scale(1)}
                >
                  <Scan />
                  {zoom * 100}%
                </button>
                <button
                  type="button"
                  className={chip}
                  disabled={!image || zoom >= 4}
                  aria-label="Zoom in"
                  onClick={() => scale(zoom + 0.25)}
                >
                  <Plus />
                </button>
              </>
            )}
          </div>
          {error && (
            <pre
              role="alert"
              className="text-amber-300 text-sm whitespace-pre-wrap wrap-anywhere p-3 bg-(--slate-1) rounded-xl"
            >
              {error}
            </pre>
          )}
          {!image ? (
            <div className="grid place-items-center min-h-64 px-5 text-center rounded-xl border border-dashed border-(--slate-7) bg-(--slate-1)">
              <div>
                <p className="font-medium mb-2">
                  {error ? 'Check the source' : 'Start with Mermaid code'}
                </p>
                <p className={muted}>Paste a diagram, open an .mmd file or choose an example.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-auto rounded-xl max-h-[65dvh]" style={{ background }}>
                {framed ? (
                  <iframe
                    title="Local Mermaid preview"
                    className="block border-0 max-w-full mx-auto"
                    sandbox=""
                    referrerPolicy="no-referrer"
                    width={
                      settings.responsive ? '100%' : Math.min(4096, Math.max(160, settings.width))
                    }
                    height={Math.min(4096, Math.max(100, settings.height))}
                    srcDoc={doc}
                  />
                ) : (
                  <div
                    className="grid place-items-center min-h-80 p-5"
                    style={{ width: Math.max(1, zoom) * 100 + '%' }}
                  >
                    {/* biome-ignore lint/performance/noImgElement: Only a locally generated SVG image is displayed. */}
                    <img
                      alt="Rendered Mermaid diagram"
                      src={image}
                      style={{
                        width: Math.min(1, zoom) * 100 + '%',
                        maxHeight: zoom <= 1 ? '55dvh' : undefined,
                        objectFit: 'contain'
                      }}
                    />
                  </div>
                )}
              </div>
              {hosted && (
                <p className={muted}>
                  Preview and presentation stay local. The exported Viewer loads the interactive
                  diagram. Its presentation link opens Mermaid Viewer in a new tab.
                </p>
              )}
              {!invalid && (
                <div data-output="" className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={chip}
                      type="button"
                      onClick={() => copy(framed ? markup : svg)}
                    >
                      <Copy />
                      {framed ? 'Copy iframe' : 'Copy SVG'}
                    </button>
                    {hosted && (
                      <button className={chip} type="button" onClick={() => copy(url)}>
                        Copy Viewer URL
                      </button>
                    )}
                    {framed ? (
                      <button
                        type="button"
                        className={chip}
                        onClick={() =>
                          download(
                            'diagram.html',
                            new Blob(
                              [
                                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
                                  markup
                              ],
                              { type: 'text/html' }
                            )
                          )
                        }
                      >
                        <Download />
                        HTML
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={chip}
                          onClick={() =>
                            download('diagram.svg', new Blob([svg], { type: 'image/svg+xml' }))
                          }
                        >
                          <Download />
                          SVG
                        </button>
                        <button
                          type="button"
                          className={chip}
                          onClick={() =>
                            png(image, background).catch(() =>
                              report('PNG conversion failed. Try SVG.')
                            )
                          }
                        >
                          <Download />
                          PNG
                        </button>
                        <button
                          type="button"
                          className={chip}
                          onClick={() =>
                            download('diagram.mmd', new Blob([source], { type: 'text/plain' }))
                          }
                        >
                          <Download />
                          Source
                        </button>
                      </>
                    )}
                    {notice && (
                      <span role="status" className={muted}>
                        {notice}
                      </span>
                    )}
                  </div>
                  {hosted && url.length > 8000 && (
                    <p className={muted}>
                      This URL may exceed server limits. Use a portable snapshot for large diagrams.
                    </p>
                  )}
                  <details open={framed}>
                    <summary className="cursor-pointer text-sm text-(--soft)">
                      {framed ? 'Embed HTML' : 'SVG source'}
                    </summary>
                    <textarea
                      aria-label={framed ? 'Embed HTML' : 'SVG source'}
                      className={field + ' font-mono mt-3 text-xs! resize-y'}
                      rows={6}
                      readOnly
                      value={framed ? markup : svg}
                      onFocus={(e) => e.target.select()}
                    />
                  </details>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
