'use client'
import { useState, useRef, useEffect, useEffectEvent } from 'react'
import { Check, Copy, Eraser, Play, Square } from 'lucide-react'
import { box, heading, field, muted, small, chip, action } from '../start/ui'
import { config } from './config'
import type { Tool } from './registry'

export default function Workbench({ id, ready }: { id: Tool; ready?: () => void }) {
  const args = config[id]
  const [text, setText] = useState(id === 'uuid' ? '1' : '')
  const [other, setOther] = useState('')
  const [flags, setFlags] = useState('g')
  const [mode, choose] = useState(args.modes?.[0] ?? '')
  const [message, say] = useState('')
  const [output, show] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [copy, copied] = useState(false)
  const worker = useRef<Worker | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const initialized = useRef(false)
  const input = useRef<HTMLTextAreaElement | null>(null)
  function stop() {
    clearTimeout(timer.current)
    worker.current?.terminate()
    worker.current = null
  }
  function clear() {
    stop()
    setText('')
    setOther('')
    setFlags('g')
    choose(args.modes?.[0] ?? '')
    say('')
    show(undefined)
    copied(false)
    setBusy(false)
  }
  function connect() {
    try {
      const w = new Worker('/start-kit/' + id + '.js')
      w.onmessage = (e) => {
        if (worker.current !== w) return
        if (e.data.ready) {
          if (!initialized.current) ready?.()
          initialized.current = true
          return
        }
        stop()
        setBusy(false)
        if (e.data.error) say(e.data.error)
        else show(e.data.value)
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
  const initialize = useEffectEvent(() => {
    connect()
    window.addEventListener('pagehide', clear)
    return () => {
      window.removeEventListener('pagehide', clear)
      stop()
    }
  })
  useEffect(() => initialize(), [])
  function reset() {
    say('')
    show(undefined)
    copied(false)
  }
  function run() {
    reset()
    if (text.length + other.length > 250000) {
      say('Use at most 250,000 input characters in total.')
      return
    }
    const w = worker.current ?? connect()
    if (!w) return
    setBusy(true)
    timer.current = window.setTimeout(() => {
      stop()
      setBusy(false)
      say('Stopped after two seconds. Try a smaller input or simpler expression.')
    }, 2000)
    w.postMessage({ text, other, flags, mode })
  }
  return (
    <div className="grid grid-cols-2 max-700:grid-cols-1 gap-4 items-start">
      <form
        className={box + ' space-y-4'}
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) run()
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className={heading}>Input</h2>
          <button
            type="button"
            disabled={busy}
            className={small}
            onClick={() => {
              reset()
              setText(args.example)
              setOther(args.second ?? '')
              setFlags('g')
              choose(args.modes?.[0] ?? '')
              input.current?.focus()
            }}
          >
            Use example
          </button>
        </div>
        {args.note && <p className={muted}>{args.note}</p>}
        {args.modes && (
          <label className="block">
            {id === 'base' ? 'Input base' : id === 'cron' ? 'Time zone' : 'Mode'}
            <select
              disabled={busy}
              className={field + ' mt-1'}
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
        {id === 'regex' && (
          <label className="block">
            Flags
            <input
              className={field + ' mt-1 font-mono'}
              disabled={busy}
              value={flags}
              maxLength={10}
              onChange={(e) => {
                reset()
                setFlags(e.target.value)
              }}
            />
          </label>
        )}
        <label className="block">
          {args.label}
          <textarea
            className={field + ' mt-1 font-mono resize-y'}
            ref={input}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            autoCapitalize="none"
            rows={['json', 'base64', 'jwt', 'diff', 'url'].includes(id) ? 8 : 2}
            readOnly={busy}
            value={text}
            onChange={(e) => {
              reset()
              setText(e.target.value)
            }}
          />
        </label>
        {args.other && (
          <label className="block">
            {args.other}
            <textarea
              className={field + ' mt-1 font-mono resize-y'}
              rows={7}
              readOnly={busy}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              autoComplete="off"
              value={other}
              onChange={(e) => {
                reset()
                setOther(e.target.value)
              }}
            />
          </label>
        )}
        {id === 'timestamp' && (
          <button
            type="button"
            disabled={busy}
            className={chip}
            onClick={() => {
              reset()
              choose('Milliseconds')
              setText(String(Date.now()))
            }}
          >
            Use current time
          </button>
        )}
        <div className="flex gap-3 flex-wrap">
          <button type="submit" className={action} disabled={busy}>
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
            className={small}
            onClick={() => {
              clear()
              input.current?.focus()
            }}
          >
            <Eraser />
            Clear
          </button>
        </div>
      </form>
      <section className={box + ' min-h-52'}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className={heading}>Output</h2>
          <button
            type="button"
            disabled={output === undefined}
            className={chip}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(output ?? '')
                copied(true)
              } catch {
                say('Select and copy the result manually.')
              }
            }}
          >
            {copy ? <Check /> : <Copy />}
            {copy ? 'Copied' : 'Copy output'}
          </button>
        </div>
        <p role="status" className={muted}>
          {busy
            ? 'Running…'
            : output === undefined && !message
              ? 'Use the example or enter your own input.'
              : output !== undefined
                ? 'Output ready.'
                : ''}
        </p>
        {message && (
          <p role="alert" className="text-(--amber-11)">
            {message}
          </p>
        )}
        {id === 'color' && output && (
          <div
            className="mt-4 h-20 rounded-xl"
            style={{ backgroundColor: output.split('\n')[0] }}
          />
        )}
        {output !== undefined && (
          <pre
            className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed font-mono max-h-[58dvh] overflow-auto"
            data-output=""
          >
            {output}
          </pre>
        )}
      </section>
    </div>
  )
}
