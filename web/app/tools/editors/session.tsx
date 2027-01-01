import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Bookmark, Undo2, SlidersHorizontal, FolderOpen, RotateCcw } from 'lucide-react'
import { chip, field, muted, small } from '../../start/ui'
import { config } from '../config'
import type { Tool } from '../registry'
import {
  type Draft,
  type Source,
  type Preferences,
  compatible,
  localKey,
  pack,
  prefs,
  privateTool,
  remembered,
  unpack,
  vault
} from './storage'

export function saveBlob(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
}
export function useEditor(
  id: Tool,
  input: Omit<Draft, 'options'>,
  change: (d: Draft) => void,
  source: React.RefObject<HTMLTextAreaElement | null>,
  busy: boolean,
  limit = 0,
  count = 0,
  bound?: Draft['options']
) {
  const [options, set] = useState<Draft['options']>({})
  const draft = { ...input, options: bound ?? options }
  const [revision, bump] = useState(0)
  const [history, record] = useState<Draft[]>([])
  const [missing, need] = useState<Source[]>([])
  const [warning, warn] = useState('')
  const leaving = useRef(false),
    skip = useRef(true),
    epoch = useRef(0)
  const apply = (d: Draft) => {
    epoch.current++
    set(d.options)
    change(d)
  }
  const [mounted, mount] = useState(false)
  const hydrate = useEffectEvent(() => {
    const saved = remembered(id)
    if (saved) {
      apply({
        ...draft,
        ...saved,
        other: saved.options.adjustment ?? draft.other,
        options: { ...draft.options, ...saved.options }
      })
    }
    mount(true)
  })
  useEffect(() => {
    hydrate()
    const suspend = () => {
      leaving.current = true
    }
    const resume = () => {
      leaving.current = false
    }
    window.addEventListener('pagehide', suspend)
    window.addEventListener('pageshow', resume)
    return () => {
      window.removeEventListener('pagehide', suspend)
      window.removeEventListener('pageshow', resume)
    }
  }, [])
  const safe = JSON.stringify(prefs(id, draft))
  useEffect(() => {
    if (!mounted || leaving.current) return
    if (skip.current) {
      skip.current = false
      return
    }
    try {
      localStorage.setItem(localKey(id), safe)
    } catch {
      warn('Preferences could not be remembered in this browser.')
    }
  }, [id, mounted, safe])
  function edit(patch: Partial<Draft>) {
    if (busy) return
    const next = { ...draft, ...patch }
    if (next.text.length + next.other.length > 250000) {
      warn('Use at most 250,000 characters.')
      return
    }
    if (!privateTool(id)) record((h) => [...h.slice(-7), draft])
    apply(next)
  }
  function reset() {
    bump((n) => n + 1)
    epoch.current++
    record([])
    need([])
    warn('')
    set({})
  }
  function accept(files: File[]) {
    if (missing.length && !compatible(missing, files)) {
      const rest = files.slice(),
        ordered: File[] = []
      for (const s of missing) {
        const i = rest.findIndex((f) => f.name === s.name && f.size === s.size)
        if (i < 0 || files.length !== missing.length) {
          warn('Select the original files with matching names and sizes.')
          return false
        }
        ordered.push(...rest.splice(i, 1))
      }
      files.splice(0, files.length, ...ordered)
    }
    bump((n) => n + 1)
    need([])
    record([])
    warn('')
    epoch.current++
    return true
  }
  function select(start: number, end = start + 1) {
    const el = source.current
    if (!el) return
    el.focus()
    el.setSelectionRange(start, end)
    el.scrollTop = Math.max(
      0,
      (el.value.slice(0, start).split('\n').length - 2) *
        parseFloat(getComputedStyle(el).lineHeight)
    )
  }
  return {
    id,
    revision,
    ...draft,
    edit,
    select,
    epoch,
    reset,
    accept,
    missing,
    warning,
    warn,
    busy,
    limit,
    count,
    set: (key: string, v: string) => edit({ options: { ...draft.options, [key]: v } }),
    undo: history.length
      ? () => {
          const prev = history.at(-1)!
          record(history.slice(0, -1))
          apply(prev)
        }
      : undefined,
    restore: (d: Draft, m: Source[]) => {
      reset()
      need(m)
      apply(d)
    },
    forget: () => {
      skip.current =
        safe !==
        JSON.stringify(prefs(id, { options: {}, flags: 'g', mode: config[id].modes?.[0] ?? '' }))
      apply({
        ...draft,
        other:
          prefs(id, draft).options.adjustment !== undefined
            ? (config[id].second ?? '')
            : draft.other,
        options: {},
        mode: config[id].modes?.[0] ?? '',
        flags: 'g'
      })
      try {
        localStorage.removeItem(localKey(id))
      } catch {
        warn('Could not remove preferences.')
      }
    }
  }
}
export type Editor = ReturnType<typeof useEditor>
export function Toolbar({ e }: { e: Editor }) {
  const { id, missing } = e
  const [open, toggle] = useState(false)
  return (
    <div className="grid gap-2 min-w-0">
      <div className="flex items-center flex-wrap gap-2">
        <button
          aria-expanded={open}
          type="button"
          className={chip}
          disabled={e.busy}
          onClick={() => toggle(!open)}
        >
          <SlidersHorizontal size={15} />
          {privateTool(id) ? 'Presets' : 'Presets & projects'}
        </button>
        {e.undo && (
          <button className={chip} type="button" onClick={e.undo} disabled={e.busy}>
            <Undo2 />
            Undo edit
          </button>
        )}
      </div>
      {open && <Library key={e.revision} e={e} />}
      {!!missing.length && (
        <p role="alert" className={muted + ' wrap-anywhere'}>
          Select these sources again before running:{' '}
          {missing.map((f) => f.name + ' (' + f.size + ' B)').join(', ')}. Clear to start over.
        </p>
      )}
      {e.warning && (
        <p role="alert" className={muted}>
          {e.warning}
        </p>
      )}
    </div>
  )
}
function Library({ e }: { e: Editor }) {
  const { id, limit } = e
  const [project, kind] = useState(false),
    [name, title] = useState(''),
    [include, check] = useState(false),
    [items, list] = useState<string[]>([]),
    [message, say] = useState(''),
    [working, wait] = useState(false)
  const key = id + '/' + (project ? 'project' : 'preset') + '/'
  const file = useRef<HTMLInputElement>(null)
  const sensitive = privateTool(id)
  const label = project ? 'project' : 'preset'
  const bytes = e.files.reduce((s, f) => s + f.size, 0)
  async function refresh() {
    const ids = await vault('readonly', (s) => s.getAllKeys(IDBKeyRange.bound(key, key + '\uffff')))
    list(ids.map((k) => String(k).slice(key.length)))
  }
  useEffect(() => {
    let active = true
    vault('readonly', (s) => s.getAllKeys(IDBKeyRange.bound(key, key + '\uffff'))).then(
      (ids) => {
        if (active) list(ids.map((k) => String(k).slice(key.length)))
      },
      () => {
        if (active) say('Device storage unavailable. You can still export a project.')
      }
    )
    return () => {
      active = false
    }
  }, [key])
  async function perform(action: () => Promise<string>) {
    wait(true)
    try {
      say(await action())
    } catch (err) {
      say(
        err instanceof Error && !(err instanceof SyntaxError)
          ? err.message
          : 'Could not open this file. Your work is unchanged.'
      )
    } finally {
      wait(false)
      check(false)
    }
  }
  async function open(blob: Blob, token = e.epoch.current) {
    const { draft, missing } = await unpack(id, blob, limit, e.count)
    if (e.epoch.current !== token) throw Error('The editor changed. Try opening again.')
    e.restore(draft, missing)
    return 'Project opened.'
  }
  return (
    <fieldset
      disabled={working || e.busy}
      className="min-w-0 m-0 rounded-xl border border-solid border-(--slate-6) p-3 grid gap-3"
    >
      <div className="flex flex-wrap gap-2">
        {(sensitive ? [false] : [false, true]).map((k) => (
          <button
            className={chip}
            key={String(k)}
            type="button"
            aria-pressed={project === k}
            onClick={() => {
              kind(k)
              check(false)
              title('')
              list([])
              say('')
            }}
          >
            {k ? 'Project' : 'Preset'}
          </button>
        ))}
      </div>
      <p className={muted}>
        {project
          ? 'Saved in this browser. Includes editor text and settings. Do not save private data.'
          : 'Reuse preferences with a new input. No source or output is saved.'}
      </p>
      {project && !!e.files.length && (
        <label className={muted}>
          <input type="checkbox" checked={include} onChange={(ev) => check(ev.target.checked)} />{' '}
          Include {e.files.length} source file(s) · {bytes.toLocaleString('en-US')} B. Otherwise
          only file names and sizes are saved.
        </label>
      )}
      <input
        className={field}
        aria-label={'Name this ' + label}
        maxLength={60}
        autoComplete="off"
        placeholder={'Name this ' + label}
        value={name}
        onChange={(a) => title(a.target.value)}
      />
      <div className="flex gap-2 flex-wrap">
        <button
          className={chip}
          type="button"
          disabled={!name.trim() || (project && !!e.missing.length)}
          onClick={() =>
            perform(async () => {
              const item = project ? pack(id, e, include) : prefs(id, e)
              await vault('readwrite', (s) => s.add(item, key + name.trim()))
              await refresh()
              title('')
              return 'Saved on this device.'
            })
          }
        >
          <Bookmark />
          Save {label}
        </button>
        {project && (
          <>
            <button
              className={chip}
              disabled={!!e.missing.length}
              type="button"
              onClick={() =>
                perform(async () => {
                  saveBlob(id + '.csbuddy', pack(id, e, include))
                  return 'Export prepared.'
                })
              }
            >
              Export project
            </button>
            <input
              type="file"
              className="hidden"
              aria-label="Import project file"
              ref={file}
              accept=".csbuddy"
              onChange={(a) => {
                const f = a.target.files?.[0]
                a.target.value = ''
                if (f) void perform(() => open(f))
              }}
            />
            <button type="button" className={chip} onClick={() => file.current?.click()}>
              <FolderOpen />
              Import project
            </button>
          </>
        )}
        <button
          className={small + ' inline-flex items-center'}
          type="button"
          onClick={() => {
            e.forget()
            say('Preferences reset.')
          }}
        >
          <RotateCcw />
          Reset preferences
        </button>
      </div>
      {items.map((n) => (
        <div className="flex flex-wrap gap-2 items-center" key={n}>
          <span className={muted + ' wrap-anywhere mr-auto'}>{n}</span>
          <button
            className={chip}
            type="button"
            onClick={() =>
              perform(async () => {
                const token = e.epoch.current
                const data: Blob | Preferences = await vault('readonly', (s) => s.get(key + n))
                if (!data) throw Error('This item is no longer available.')
                if (token !== e.epoch.current) throw Error('The editor changed. Try opening again.')
                if (data instanceof Blob) return open(data, token)
                const saved = prefs(id, data)
                e.edit({ ...saved, other: saved.options.adjustment ?? e.other })
                return 'Preset applied.'
              })
            }
          >
            {project ? 'Open' : 'Apply'}
          </button>
          <button
            type="button"
            className={small}
            onClick={() =>
              perform(async () => {
                await vault('readwrite', (s) => s.delete(key + n))
                await refresh()
                return 'Deleted.'
              })
            }
          >
            Delete
          </button>
        </div>
      ))}
      <p role="status" className={muted + ' wrap-anywhere'}>
        {message}
      </p>
    </fieldset>
  )
}
