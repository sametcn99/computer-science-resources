'use client'
import { workerURL } from './worker-url'
import { lazy, Suspense, useState, useRef, useEffect, useEffectEvent } from 'react'
import {
  ArrowLeftToLine,
  Braces,
  FileOutput,
  FolderOpen,
  FlaskConical,
  SquareTerminal,
  Download,
  Check,
  Copy,
  Eraser,
  Play,
  Square
} from 'lucide-react'
import { box, heading, field, muted, small, chip, action } from '../start/ui'
import { config } from './config'
import { Preview } from './preview'
import Laboratory from './laboratory'
import Mermaid from './mermaid'
import { type Tool, workerFor } from './registry'

import { Secret } from './editors/controls'
import { Panel } from './editors/panel'
import { extension } from './editors/export'
import { Results } from './editors/results'
import { useEditor } from './editors/session'
const Favicon = lazy(() => import('./favicon'))

export type ToolEvents = { ready?: () => void; onSuccess?: () => void }

export default function Workbench({ id, ...events }: { id: Tool } & ToolEvents) {
  if (id === 'favicon-pack')
    return (
      <Suspense fallback={<p className={muted}>Loading the favicon editor…</p>}>
        <Favicon {...events} />
      </Suspense>
    )
  if (id === 'mermaid' || id === 'mermaid-iframe' || id === 'mermaid-presentation')
    return <Mermaid key={id} id={id} {...events} />
  if (workerFor(id) === 'lab') return <Laboratory key={id} id={id} {...events} />
  return <StandardWorkbench key={id} id={id} {...events} />
}
function StandardWorkbench({ id, ready, onSuccess }: { id: Tool } & ToolEvents) {
  const args = config[id]
  const pictures = workerFor(id) === 'pictures'
  const binary = pictures || (workerFor(id) === 'files' && id !== 'file-recover')
  const [upload, setUpload] = useState<File>()
  const [text, setText] = useState(id === 'uuid' ? '1' : '')
  const [other, setOther] = useState('')
  const [flags, setFlags] = useState('g')
  const [mode, choose] = useState(args.modes?.[0] ?? '')
  const [message, say] = useState('')
  const [output, show] = useState<string>()
  const encodedImage = pictures && output?.startsWith('data:image/')
  const binaryOutput = encodedImage || id === 'file-compress' || id === 'file-recover'
  const [busy, setBusy] = useState(false)
  const [copy, copied] = useState(false)
  const worker = useRef<Worker | null>(null)
  const panel = useRef<HTMLElement>(null)
  const loaded = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const initialized = useRef(false)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const sequence = useRef(0)
  const editor = useEditor(
    id,
    { text, other, mode, flags, files: upload ? [upload] : [] },
    (d) => {
      reset()
      setText(d.text)
      setOther(d.other)
      choose(d.mode)
      setFlags(d.flags)
      setUpload(d.files[0])
    },
    input,
    busy,
    binary ? 8000000 : 0,
    binary ? 1 : 0
  )
  function stop() {
    clearTimeout(timer.current)
    timer.current = undefined
    worker.current?.terminate()
    worker.current = null
    loaded.current = false
  }
  function clear() {
    editor.reset()
    sequence.current++
    stop()
    setUpload(undefined)
    setText('')
    setOther('')
    setFlags('g')
    choose(args.modes?.[0] ?? '')
    say('')
    show(undefined)
    copied(false)
    setBusy(false)
  }
  function schedule(ready: boolean) {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(
      () => {
        stop()
        setBusy(false)
        say(
          ready
            ? pictures
              ? 'Image processing stopped after 30 seconds. Try a smaller image.'
              : 'Stopped after two seconds. Try a smaller input or simpler expression.'
            : 'Tool download timed out. Check your connection and try again.'
        )
      },
      ready ? (pictures ? 30000 : 2000) : 15000
    )
  }
  function connect() {
    try {
      const w = new Worker(workerURL(workerFor(id)))
      w.onmessage = (e) => {
        if (worker.current !== w) return
        if (e.data.ready) {
          loaded.current = true
          if (timer.current !== undefined) schedule(true)
          if (!initialized.current) ready?.()
          initialized.current = true
          return
        }
        stop()
        setBusy(false)
        if (e.data.error) say(e.data.error)
        else {
          show(e.data.value)
          onSuccess?.()
        }
      }
      w.onerror = (e) => {
        e.preventDefault()
        if (worker.current === w) {
          stop()
          setBusy(false)
          say('Tool unavailable. Retry after reconnecting.')
        }
      }
      worker.current = w
      return w
    } catch {
      say('This browser could not start the tool.')
      return null
    }
  }
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.key === 'Enter' &&
      (e.ctrlKey || e.metaKey) &&
      !e.isComposing &&
      !e.repeat &&
      !busy &&
      !document.querySelector('[role=dialog]')
    ) {
      e.preventDefault()
      run()
    }
  })
  const initialize = useEffectEvent(() => {
    connect()
    const listener = (e: KeyboardEvent) => onKey(e)
    document.addEventListener('keydown', listener)
    window.addEventListener('pagehide', clear)
    return () => {
      document.removeEventListener('keydown', listener)
      window.removeEventListener('pagehide', clear)
      stop()
    }
  })
  useEffect(() => initialize(), [])
  useEffect(() => {
    if (
      (output !== undefined || message) &&
      matchMedia('(max-width: 700px)').matches &&
      panel.current &&
      panel.current.getBoundingClientRect().top > window.innerHeight * 0.55
    )
      panel.current.scrollIntoView({ block: 'center' })
  }, [output, message])
  function reset() {
    editor.epoch.current++
    sequence.current++
    say('')
    show(undefined)
    copied(false)
  }
  function run() {
    if (editor.missing.length) return
    reset()
    if (text.length + other.length > 250000) {
      say('Use at most 250,000 input characters in total.')
      return
    }
    const w = worker.current ?? connect()
    if (!w) return
    setBusy(true)
    schedule(loaded.current)
    w.postMessage({ id, text, other, flags, mode, options: editor.options, file: upload })
  }
  function download() {
    if (output === undefined) return
    const a = document.createElement('a')
    const encoded = binaryOutput || id === 'qr'
    const ext =
      id === 'file-compress'
        ? 'gz'
        : id === 'file-recover'
          ? 'bin'
          : encoded
            ? output.slice(11, output.indexOf(';')).replace('svg+xml', 'svg')
            : extension(id, mode, output)
    a.download =
      'csbuddy-' + id + '.' + (id === 'calendar-ics' ? 'ics' : id === 'vcard' ? 'vcf' : ext)
    const payload = encoded
      ? Uint8Array.from(atob(output.slice(output.indexOf(',') + 1)), (c) => c.charCodeAt(0))
      : output
    a.href = URL.createObjectURL(
      new Blob([payload], {
        type: encoded ? 'application/octet-stream' : 'text/plain;charset=utf-8'
      })
    )
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  async function load(file: File) {
    reset()
    const version = sequence.current
    if (binary) {
      if (file.size > 8000000) {
        setUpload(undefined)
        setText('')
        say('Use a file no larger than 8 MB.')
        return
      }
      if (!editor.accept([file])) return
      setUpload(file)
      if (!other.trim() && args.second) setOther(args.second)
      setText(file.name)
      return
    }
    if (file.size > 1000000) {
      say('Use a UTF-8 text file no larger than 1 MB.')
      return
    }
    try {
      const content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (sequence.current !== version) return
      if (content.length + other.length > 250000 || content.includes('\0')) {
        say('Use a text file with at most 250,000 characters including the other field.')
        return
      }
      setText(content)
      input.current?.focus()
    } catch {
      if (version === sequence.current) say('Could not read this file as UTF-8 text.')
    }
  }
  const props = {
    spellCheck: false,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    readOnly: busy
  }
  const disabled = output === undefined
  const short = [
    'qr-image',
    'uuid',
    'timestamp',
    'cron',
    'base',
    'color',
    'regex',
    'units',
    'calendar',
    'maths',
    'design',
    'generators'
  ].includes(workerFor(id))
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,370px),1fr))] gap-5">
      <form
        noValidate
        className={box + ' flex flex-col gap-4'}
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) run()
        }}
      >
        <div className="flex gap-2 items-center flex-wrap">
          <h2 className={heading + ' mr-auto'}>
            <SquareTerminal aria-hidden="true" className="text-(--mint-9)" />
            Input
          </h2>
          <input
            ref={file}
            aria-label={binary ? 'Choose local file' : 'Open text file'}
            accept={pictures ? 'image/png,image/jpeg,image/webp' : undefined}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void load(f)
            }}
          />
          <button
            type="button"
            disabled={busy}
            title={binary ? 'Choose file' : 'Open UTF-8 text file'}
            aria-label={binary ? 'Open file' : 'Open UTF-8 text file'}
            className={small + ' inline-flex items-center'}
            onClick={() => file.current?.click()}
          >
            <FolderOpen />
            {binary ? 'Open file' : null}
          </button>
          <button
            type="button"
            disabled={busy}
            className={chip}
            onClick={() => {
              reset()
              setUpload(undefined)
              editor.reset()
              setText(args.example)
              setOther(args.second ?? '')
              setFlags('g')
              choose(args.modes?.[0] ?? '')
              input.current?.focus()
            }}
          >
            <FlaskConical />
            Use example
          </button>
        </div>
        {args.modes && (
          <label className="flex items-center justify-between gap-3 text-sm text-(--soft)">
            <span className="shrink-0">
              {id === 'base'
                ? 'Input base'
                : id === 'cron'
                  ? 'Time zone'
                  : workerFor(id) === 'units'
                    ? 'From'
                    : id === 'qr'
                      ? 'Correction'
                      : 'Mode'}
            </span>
            <select
              value={mode}
              disabled={busy}
              className={field + ' max-w-72 text-sm'}
              onChange={(e) => {
                const options = { ...editor.options }
                if (id === 'mix') delete options.share
                if (id === 'gradient') delete options.angle
                editor.edit({ mode: e.target.value, options })
              }}
            >
              {args.modes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
        {id === 'regex' && (
          <label className="flex items-center gap-3 text-sm text-(--soft)">
            Flags
            <input
              className={field + ' font-mono'}
              disabled={busy}
              value={flags}
              maxLength={10}
              autoComplete="off"
              onChange={(e) => {
                reset()
                setFlags(e.target.value)
              }}
            />
          </label>
        )}
        <label className="flex flex-col grow gap-2 text-sm text-(--soft)">
          {args.label}
          <textarea
            {...props}
            className={
              field +
              ' font-mono text-[16px] grow resize-y p-4 leading-relaxed placeholder:text-(--soft)'
            }
            ref={input}
            readOnly={busy || pictures}
            onClick={() => {
              if (pictures && !busy) file.current?.click()
            }}
            placeholder={args.example}
            rows={binary ? 3 : args.other ? 3 : short ? 4 : 9}
            value={text}
            onChange={(e) => {
              reset()
              setUpload(undefined)
              setText(e.target.value)
            }}
          />
        </label>
        {id === 'hmac' ? (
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
            <label className="block text-sm text-(--soft)">
              {args.other}
              <textarea
                {...props}
                className={
                  field + ' font-mono text-[16px] mt-2 p-4 resize-y placeholder:text-(--soft)'
                }
                rows={
                  ['diff', 'regex', 'sets', 'json-merge', 'matrix', 'zone'].includes(id) ? 4 : 2
                }
                placeholder={args.second}
                value={other}
                onChange={(e) => {
                  reset()
                  setOther(e.target.value)
                }}
              />
            </label>
          )
        )}

        {args.note && <p className={muted}>{args.note}</p>}
        {id === 'timestamp' && (
          <button
            type="button"
            disabled={busy}
            className={chip + ' self-start'}
            onClick={() => {
              reset()
              choose('Milliseconds')
              setText(String(Date.now()))
            }}
          >
            Use current time
          </button>
        )}
        <div className="flex gap-2 items-center flex-wrap">
          <button type="submit" disabled={busy} className={action + ' min-h-11'}>
            <Play />
            {args.button}
          </button>
          {busy && (
            <button
              type="button"
              className={chip}
              onClick={() => {
                stop()
                setBusy(false)
                say('Stopped.')
              }}
            >
              <Square />
              Stop
            </button>
          )}
          <button
            type="button"
            className={small + ' inline-flex items-center'}
            onClick={() => {
              clear()
              input.current?.focus()
            }}
          >
            <Eraser />
            Clear
          </button>
          <span className="text-xs tabular-nums ml-auto text-(--soft)">
            {upload
              ? upload.size.toLocaleString('en-US') + ' bytes'
              : (text.length + other.length).toLocaleString('en-US') + ' chars'}
          </span>
        </div>
        <Panel e={editor} />
      </form>
      <section ref={panel} className={box + ' flex flex-col min-h-72 gap-4'}>
        <div className="flex gap-2 items-center flex-wrap">
          <h2 className={heading + ' mr-auto'}>
            <FileOutput aria-hidden="true" className="text-(--violet-11)" />
            Output
          </h2>
          {id !== 'qr' && !pictures && !binaryOutput && (
            <button
              type="button"
              className={small + ' inline-flex items-center'}
              disabled={disabled}
              title="Move output to input"
              aria-label="Move output to input"
              onClick={() => {
                if (output === undefined) return
                if (output.length + other.length > 250000) {
                  say('Result exceeds the input size limit.')
                  return
                }
                setUpload(undefined)
                setText(output)
                reset()
                if (
                  args.modes?.length === 2 &&
                  [
                    'time-12',
                    'timecode',
                    'ip-number',
                    'base58',
                    'base36',
                    'base32hex',
                    'crockford',
                    'base45',
                    'ascii85',
                    'z85',
                    'base64-hex',
                    'base32-64',
                    'unicode-points',
                    'utf32',
                    'varint',
                    'zigzag',
                    'json-pointer-token',
                    'mime-word',
                    'netstring',
                    'json-array-lines',
                    'json-transpose',
                    'json-entries',
                    'excel-date',
                    'julian-date',
                    'decimal-hours',
                    'octal',
                    'utf16',
                    'quoted-printable',
                    'uri',
                    'gzip-text',
                    'percent-bytes',
                    'gray-code',
                    'rle',
                    'hsv',
                    'cmyk',
                    'signed-bits',
                    'xml-escape',
                    'base64',
                    'url',
                    'base64url',
                    'binary',
                    'decimal',
                    'hex',
                    'unicode',
                    'unicode-escape',
                    'base32',
                    'entities',
                    'data-uri',
                    'morse',
                    'yaml',
                    'toml',
                    'yaml-toml',
                    'csv',
                    'tsv',
                    'json-lines',
                    'json-string',
                    'http-date',
                    'duration'
                  ].includes(id)
                )
                  choose(args.modes[mode === args.modes[0] ? 1 : 0])
                input.current?.focus()
              }}
            >
              <ArrowLeftToLine />
            </button>
          )}
          <button
            type="button"
            className={id === 'qr' ? chip : small + ' inline-flex items-center'}
            disabled={disabled}
            onClick={download}
            title="Download result"
            aria-label={
              id === 'qr'
                ? editor.options.format === 'SVG'
                  ? 'Save SVG'
                  : 'Save GIF'
                : binaryOutput
                  ? 'Save file'
                  : 'Download result'
            }
          >
            <Download />
            {id === 'qr'
              ? editor.options.format === 'SVG'
                ? 'Save SVG'
                : 'Save GIF'
              : binaryOutput
                ? 'Save file'
                : null}
          </button>
          <button
            type="button"
            disabled={disabled}
            className={chip}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(output ?? '')
                copied(true)
              } catch {
                say('Clipboard access unavailable. Select and copy the result manually.')
              }
            }}
          >
            {copy ? <Check /> : <Copy />}
            {copy ? 'Copied' : id === 'qr' || binaryOutput ? 'Copy data URL' : 'Copy output'}
          </button>
        </div>
        <div
          className={
            'grow rounded-xl border border-solid border-(--slate-6) bg-(--slate-1) p-4 min-w-0 ' +
            (disabled ? 'grid place-items-center text-center min-h-44' : '')
          }
        >
          {message && (
            <p role="alert" className="text-(--amber-11) leading-relaxed wrap-anywhere">
              {message}
            </p>
          )}
          {disabled && !message && (
            <div className="flex flex-col items-center gap-4 text-(--soft) px-4">
              <span className="text-(--violet-11) bg-(--violet-3) rounded-2xl size-14 grid place-items-center">
                <Braces className="size-7!" />
              </span>
              <p>{busy ? 'Running…' : 'Results appear here'}</p>
              {!busy && <p className={muted}>Try the example or enter your own input.</p>}
            </div>
          )}
          {output !== undefined && (
            <>
              {!binaryOutput && id !== 'qr' && <Results e={editor} value={output} />}
              <Preview id={id} output={output} />
              {binaryOutput && (
                <p data-output="" className={muted + ' mt-3'}>
                  {output.slice(5, output.indexOf(';'))} ·{' '}
                  {(
                    Math.floor((output.length - output.indexOf(',') - 1) * 0.75) -
                    (output.endsWith('==') ? 2 : output.endsWith('=') ? 1 : 0)
                  ).toLocaleString('en-US')}{' '}
                  bytes
                </p>
              )}
              {id !== 'qr' && !binaryOutput && (
                <pre
                  className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed font-mono max-h-[58dvh] overflow-auto m-0 text-(--slate-12) not-first:mt-4"
                  data-output=""
                >
                  {output}
                </pre>
              )}
            </>
          )}
        </div>
        <p role="status" className={muted}>
          {busy
            ? 'Running…'
            : output !== undefined
              ? output === ''
                ? 'Output ready. Empty result.'
                : 'Output ready.'
              : !message
                ? 'Waiting for input.'
                : ''}
        </p>
      </section>
    </div>
  )
}
