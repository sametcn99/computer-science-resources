import { createNotifications, Notifications } from '../notice'
import { Wordmark } from '../wordmark'
import { backupSchema, decodeRecipe } from '../../../shared/connection-transfer'
import { deliveryError } from '../../../shared/delivery-status'
import {
  BackupImport,
  downloadBackup,
  Success,
  Health,
  ShareRecipe,
  lastAttempt
} from './connection-tools'
import * as Dialog from '@radix-ui/react-dialog'
import {
  BookOpen,
  Webhook,
  X,
  Plus,
  Rss,
  Ellipsis,
  Send,
  Pause,
  Play,
  History,
  Pencil,
  Copy,
  Link2,
  KeyRound,
  Trash2,
  Download,
  Import,
  ChevronDown,
  ShieldCheck,
  LoaderCircle
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Config, Connection } from '../../../shared/connections'
import { Recipes } from './connection-recipes'
import { Editor, providers, type Props } from './connection-editor'

import { ModePicker, SecurityTools } from './security-tools'
import { storageKey, keys, remember, api, initialize, backupKeys } from './connection-client'
import { useConnectionTools } from './connection-webmcp'

export function Connections(
  props: Props & {
    trigger: RefObject<HTMLButtonElement | null>
    fallback: RefObject<HTMLButtonElement | null>
  }
) {
  const [channel] = useState(createNotifications)
  const { notify, clear, copyText } = channel
  const focusId = useRef('')
  const hasChanges = useRef<() => boolean>(null)
  function canLeaveEditor() {
    return !hasChanges.current?.() || window.confirm('Discard unsaved changes to this connection?')
  }
  const [hosted, setHosted] = useState(false)
  useEffect(() => {
    void initialize().catch(() => {})
  }, [])
  function backup(id?: string) {
    try {
      const saved = backupKeys(id)
      downloadBackup(saved)
      const legacy = JSON.parse(localStorage.getItem(storageKey) || '{}')
      if (
        Object.keys(saved).some((k) => legacy[k]) &&
        confirm('Check that you saved the backup. Remove these old keys from browser storage?')
      ) {
        for (const k of Object.keys(saved)) if (legacy[k]) delete legacy[k]
        localStorage.setItem(storageKey, JSON.stringify(legacy))
      }
    } catch (e) {
      setMessage((e as Error).message)
    }
  }
  const [open, show] = useState(false)
  const [tab, setTab] = useState('My connections')
  const [success, setSuccess] = useState('')
  const [items, setItems] = useState<Connection[]>([])
  const [edit, setEdit] = useState<Connection | null>()
  const [copy, setCopy] = useState<Config>()
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [recovery, setRecovery] = useState('')
  const [stopLink, setStopLink] = useState('')
  const [endpoint, setEndpoint] = useState('')
  const [proof, setProof] = useState('')
  const [requested, setRequested] = useState(false)
  const [expanded, expand] = useState('')
  const completed = items.find((item) => item.id === success && item.status === 'active')
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++generation.current
    await initialize().catch(() => {})
    const results = await Promise.allSettled(Object.keys(keys()).map((id) => api(id)))
    if (request !== generation.current) return
    setItems(results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])))
    if (results.some((r) => r.status === 'rejected'))
      setMessage('Some connections are unavailable. Check your recovery keys or service.')
  }, [])
  useConnectionTools({
    blocked: open || busy,
    open(view) {
      setTab(view.tab)
      setHosted(false)
      setEdit(view.edit)
      setCopy(view.draft)
      setSuccess('')
      setStopLink('')
      setCode('')
      setMessage(view.message ?? '')
      focusId.current = view.id ?? ''
      expand(view.id ?? '')
      props.onSources()
      show(true)
    }
  })
  async function run(work: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await work()
      await refresh()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }
  function copyLink(id: string) {
    void run(async () => {
      const { code: token } = await api(id, 'pair', {})
      if (!token) throw Error('Import your recovery link first.')
      await copyText(
        location.origin + '/rss#pair=' + id + '.' + token,
        'One-time pairing link copied. Valid for five minutes.'
      )
    })
  }
  function restore(file: File) {
    void run(async () => {
      if (file.size > 1048576) throw Error('Backup exceeds 1 MiB.')
      const parsed = backupSchema.safeParse(
        await file.text().then((t) => {
          try {
            return JSON.parse(t)
          } catch {
            return null
          }
        })
      )
      if (!parsed.success)
        throw Error('Invalid private recovery backup. Choose a version 1 JSON backup.')
      const entries = Object.entries(parsed.data.connections)
      if (!entries.length) throw Error('This backup is empty.')
      const accepted: Record<string, string> = {}
      for (let i = 0; i < entries.length; i += 5) {
        await Promise.all(
          entries.slice(i, i + 5).map(async ([id, token]) => {
            try {
              await api(id, '', undefined, 'GET', token)
              accepted[id] = token
            } catch {
              return
            }
          })
        )
      }
      const n = Object.keys(accepted).length
      if (n) {
        for (const [id, token] of Object.entries(accepted)) remember(id, token)
        setTab('My connections')
      }
      setMessage(
        n +
          ' verified · ' +
          (entries.length - n) +
          ' unavailable or expired. Existing keys preserved for skipped entries.'
      )
    })
  }
  useEffect(() => {
    if (/^#unsubscribe=[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(location.hash)) {
      setStopLink(location.hash.slice('#unsubscribe='.length))
      history.replaceState(null, '', location.pathname + location.search)
      show(true)
    } else if (location.hash.startsWith('#pair=')) {
      setTab('Import')
      setRecovery(location.hash)
      history.replaceState(null, '', location.pathname + location.search)
      show(true)
    } else if (location.hash.startsWith('#connection=')) {
      setTab('Import')
      setRecovery(location.hash.slice(12))
      history.replaceState(null, '', location.pathname + location.search)
      show(true)
    } else if (location.hash.startsWith('#recipe=')) {
      try {
        setCopy(decodeRecipe(location.hash.slice(8)))
        setHosted(false)
        setEdit(null)
        setMessage('Shared recipe. Review the filters and supply your own destination.')
      } catch {
        setMessage('Invalid recipe link. Ask the sender for a new copy.')
        setTab('Recipes')
      }
      history.replaceState(null, '', location.pathname + location.search)
      show(true)
    }
  }, [])
  useEffect(() => {
    if (!open || edit !== undefined || tab !== 'My connections' || stopLink) return
    void refresh()
    const timer = setInterval(refresh, 5000)
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) void refresh()
    }
    window.addEventListener('storage', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', sync)
    }
  }, [open, refresh, edit, tab, stopLink])
  function save(config: Config, draftId?: string) {
    void run(async () => {
      const result = await api(edit?.id, '', { ...config, draftId }, edit ? 'PATCH' : 'POST')
      if (result.token) remember(result.id, result.token)
      setEdit(undefined)
      setTab('My connections')
      setSuccess(!edit ? result.id : '')
      expand(result.id)
      setCode('')
      if (edit) notify('Changes saved.', 'success')
    })
  }
  function action(id: string, name: string, body = {}) {
    void run(async () => {
      const result = await api(id, name, body)
      if (result.token) remember(id, result.token)
      setCode('')
      if (name === 'verify') {
        setSuccess(id)
        return
      }
      if (name === 'rotate') setMessage('Key rotated. Download a new recovery backup.')
      else
        notify(
          name === 'test' ? 'Test queued. Check delivery history below.' : 'Updated.',
          'success'
        )
    })
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value && !canLeaveEditor()) return
        if (!value) {
          setCode('')
          setRecovery('')
          setProof('')
          setEndpoint('')
          setRequested(false)
        }
        clear()
        show(value)
        if (value) {
          setEdit(undefined)
          setStopLink('')
          setTab(Object.keys(keys()).length ? 'My connections' : 'Recipes')
          setSuccess('')
          setMessage('')
          props.onSources()
        }
      }}
    >
      <Dialog.Trigger ref={props.trigger} className="@max-[830px]:hidden!">
        <Webhook aria-hidden="true" />
        Connections
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-20 bg-black/55 backdrop-blur-[3px] motion-safe:data-[state=open]:animate-overlay-enter motion-safe:data-[state=closed]:animate-overlay-exit" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            if (!props.trigger.current?.getClientRects().length) {
              event.preventDefault()
              props.fallback.current?.focus()
            }
          }}
          className="fixed inset-y-0 right-0 z-21 w-full max-w-[540px] flex flex-col bg-(--slate-2) text-(--slate-12) text-[13px] shadow-2xl [border-left:1px_solid_var(--slate-6)]
          [--panel-offset-x:100%] motion-safe:data-[state=open]:animate-panel-enter motion-safe:data-[state=closed]:animate-panel-exit
          max-620:top-auto max-620:h-mobile-dialog max-620:max-w-none max-620:rounded-t-2xl max-620:[--panel-offset-x:0] max-620:[--panel-offset-y:100%]
          [&_button]:inline-flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-1.5 [&_button]:min-h-9 [&_button]:rounded-lg [&_button]:px-3 [&_button]:py-2 [&_button]:bg-(--slate-3) [&_button]:font-medium [&_button]:[border:1px_solid_var(--slate-6)]
          [&_button:hover]:bg-(--slate-5) [&_button:disabled]:opacity-45 [&_button:disabled]:cursor-not-allowed [&_button:enabled:active]:scale-[.97] motion-safe:[&_button]:transition [&_button_svg]:shrink-0
          [&_button[aria-pressed=true]]:bg-(--mint-3) [&_button[aria-pressed=true]]:border-(--mint-8) [&_button[aria-pressed=true]]:text-(--mint-12)
          [&_.primary]:bg-(--mint-9)! [&_.primary]:text-black! [&_.primary]:font-semibold [&_.primary]:border-transparent! [&_.primary:hover]:brightness-105
          [&_label]:grid [&_label]:gap-2 [&_label]:font-medium [&_small]:text-(--soft) [&_small]:text-xs [&_small]:leading-relaxed
          [&_details]:rounded-xl [&_details]:[border:1px_solid_var(--slate-6)] [&_details]:p-3 [&_summary]:cursor-pointer [&_summary]:flex [&_summary]:items-center [&_summary]:gap-2 [&_summary]:font-medium [&_summary::-webkit-details-marker]:hidden [&_details[open]>summary>svg:last-child]:rotate-180
          [&_:is(input,textarea,select)]:min-w-0 [&_:is(input,textarea,select)]:max-w-full [&_:is(input,textarea,select)]:[border:1px_solid_var(--slate-7)] [&_:is(input,textarea,select)]:rounded-lg [&_:is(input,textarea,select)]:p-2.5 [&_:is(input,textarea,select)]:bg-(--slate-1) [&_:is(input,textarea,select)]:font-normal [&_:is(input,textarea,select):focus]:outline-(--mint-9) [&_select]:cursor-pointer"
        >
          <div className="flex items-center justify-between px-5 py-4 [border-bottom:1px_solid_var(--slate-6)]">
            <Dialog.Title className="text-xl font-semibold flex gap-2 items-center">
              <span className="grid place-items-center size-9 rounded-xl bg-(--mint-3) text-(--mint-11)">
                <Webhook size={20} />
              </span>
              {edit === undefined ? 'Connections' : edit ? 'Edit connection' : 'New connection'}
            </Dialog.Title>
            <a
              href="/docs/rss-connections"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="RSS Connections guide (opens in a new tab)"
              title="RSS Connections guide"
              className="ml-auto mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 min-h-9 text-(--mint-11) hover:bg-(--mint-3) motion-safe:transition-colors"
            >
              <BookOpen size={16} aria-hidden="true" />
              <span className="max-440:hidden">Guide</span>
            </a>
            <Dialog.Close
              className="px-2! bg-transparent! border-transparent!"
              aria-label="Close connections"
            >
              <X size={16} />
            </Dialog.Close>
          </div>
          <Notifications channel={channel} />
          <Dialog.Description className="sr-only">
            Send RSS articles to your apps, even when this tab is closed.
          </Dialog.Description>
          <p
            role="status"
            className="flex gap-2 items-center empty:hidden px-5 py-2 bg-(--slate-3) text-(--mint-11)"
          >
            {busy && <LoaderCircle size={16} className="motion-safe:animate-spin" />}
            {message}
          </p>
          <fieldset
            key={edit === undefined ? (completed ? 'success' : tab) : 'editor'}
            disabled={busy}
            className="grid content-start gap-4 min-w-0 min-h-0 overflow-y-auto overscroll-contain m-0 p-5 max-440:p-4 [border:0] motion-safe:animate-overlay-enter"
          >
            {stopLink ? (
              <div className="grid gap-4">
                <strong className="text-base">Stop RSS deliveries?</strong>
                <span>
                  This cancels queued messages for the connection that sent this link. New
                  deliveries will require webhook verification.
                </span>
                <div className="flex gap-2">
                  <Dialog.Close>Cancel</Dialog.Close>
                  <button
                    type="button"
                    className="primary"
                    onClick={() =>
                      run(async () => {
                        const [id, token] = stopLink.split('.')
                        await api(id, 'unsubscribe', { token }, 'POST', '')
                        setStopLink('')
                        notify('Unsubscribed. RSS deliveries have stopped.', 'success')
                      })
                    }
                  >
                    Unsubscribe
                  </button>
                </div>
              </div>
            ) : completed ? (
              <Success
                item={completed}
                copy={() => copyLink(completed.id)}
                backup={() => backup()}
                done={() => {
                  setSuccess('')
                  setMessage('')
                  expand('')
                }}
                test={() => {
                  setSuccess('')
                  expand(completed.id)
                  action(completed.id, 'test')
                }}
              />
            ) : edit === null && !hosted ? (
              <ModePicker
                recipe={copy}
                hosted={() => setHosted(true)}
                cancel={() => setEdit(undefined)}
              />
            ) : edit !== undefined ? (
              <Editor
                {...props}
                ref={hasChanges}
                existing={edit?.config}
                duplicate={copy}
                cancel={() => {
                  if (canLeaveEditor()) setEdit(undefined)
                }}
                save={save}
                previewDraft={
                  edit && edit.status !== 'active'
                    ? undefined
                    : (config, preview, draftId, draftCode) =>
                        api(
                          edit?.id,
                          '',
                          { ...config, preview, draftId, draftCode },
                          edit ? 'PATCH' : 'POST'
                        )
                }
              />
            ) : (
              <>
                <nav
                  aria-label="Connection sections"
                  className="grid grid-cols-[1.5fr_1fr_1fr] gap-1 p-1 rounded-xl bg-(--slate-1)"
                >
                  {['My connections', 'Recipes', 'Import'].map((label) => (
                    <button
                      key={label}
                      type="button"
                      className="px-1! border-transparent! bg-transparent! aria-pressed:bg-(--mint-3)! text-xs"
                      aria-pressed={label === tab}
                      onClick={() => {
                        setTab(label)
                        setMessage('')
                        expand('')
                        setCode('')
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {tab !== 'Import' && (
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">
                      {tab === 'Recipes'
                        ? 'Start from a recipe'
                        : items.length + ' connection' + (items.length === 1 ? '' : 's')}
                    </strong>
                    <button
                      type="button"
                      className="primary min-h-11!"
                      onClick={() => {
                        setMessage('')
                        setCopy(undefined)
                        setHosted(false)
                        setEdit(null)
                      }}
                    >
                      <Plus size={17} />
                      New connection
                    </button>
                  </div>
                )}
                {tab === 'Recipes' && (
                  <>
                    <small>
                      Turn articles into personal feeds, messages and automated workflows. No
                      <Wordmark /> account or OAuth required.
                    </small>
                    <Recipes
                      choose={(recipe) => {
                        setCopy(recipe)
                        setMessage('')
                        setHosted(false)
                        setEdit(null)
                      }}
                    />
                  </>
                )}
                {tab === 'My connections' && (
                  <>
                    {!items.length && (
                      <div className="text-center grid gap-3 p-5">
                        <strong>No connections loaded</strong>
                        <small>
                          Start with a recipe or import a private backup from another device.
                        </small>
                        <button type="button" onClick={() => setTab('Recipes')}>
                          Browse recipes
                        </button>
                      </div>
                    )}
                    {items.map((item) => {
                      const {
                        id,
                        status,
                        config,
                        host,
                        stats,
                        deliveries,
                        deleteAt,
                        pauseReason,
                        feedToken
                      } = item
                      const Icon = config.feedOnly ? Rss : providers[config.provider]
                      return (
                        <section
                          key={id}
                          ref={(node) => {
                            if (node && focusId.current === id) {
                              focusId.current = ''
                              node.scrollIntoView({ block: 'nearest' })
                            }
                          }}
                          className="grid min-w-0 gap-3 rounded-xl [border:1px_solid_var(--slate-6)] p-4 bg-(--slate-1)"
                        >
                          <div className="flex justify-between gap-2">
                            <div className="flex gap-2 items-center min-w-0">
                              <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-(--mint-3) text-(--mint-11)">
                                <Icon size={16} />
                              </span>
                              <strong className="text-base wrap-anywhere min-w-0">
                                {config.name}
                              </strong>
                            </div>
                            <Health item={item} />
                          </div>
                          <small className="wrap-anywhere">
                            {config.feedOnly
                              ? 'Personal RSS · Atom · JSON Feed'
                              : config.provider +
                                ' · ' +
                                config.schedule +
                                (['Daily', 'Weekly'].includes(config.schedule)
                                  ? ' at ' + config.time + ' ' + config.timezone
                                  : '') +
                                ' · ' +
                                host}
                            {config.mostRead &&
                              ' · Most Read ' + config.mostRead + ' · Top ' + config.limit}
                            {!!config.sources.length && ' · ' + config.sources.length + ' sources'}
                          </small>
                          {stats?.lastDelivered && (
                            <small title={new Date(stats.lastDelivered).toLocaleString()}>
                              Last delivery {lastAttempt(stats.lastDelivered)}
                            </small>
                          )}
                          {item.lastAttempt && item.lastAttempt !== stats?.lastDelivered && (
                            <small title={new Date(item.lastAttempt).toLocaleString()}>
                              Last attempt {lastAttempt(item.lastAttempt)} ·{' '}
                              {item.lastCode ? 'HTTP ' + item.lastCode : 'No response'}
                            </small>
                          )}
                          {item.lastCode != null &&
                            (item.lastCode < 200 || item.lastCode >= 300) && (
                              <small className="text-(--amber-11)!">
                                {deliveryError(item.lastCode)}
                              </small>
                            )}
                          {status === 'active' && feedToken && (
                            <div className="grid gap-2 p-3 bg-(--slate-2) rounded-xl">
                              <strong className="flex items-center gap-2">
                                <Rss size={15} className="text-(--mint-11)" />
                                Personal feed links
                              </strong>
                              <small>Anyone with a link can read up to 50 matching articles.</small>
                              {(['xml', 'atom', 'json'] as const).map((ext) => {
                                const label = { xml: 'RSS 2.0', atom: 'Atom', json: 'JSON Feed' }[
                                  ext
                                ]
                                const url = location.origin + '/feeds/' + feedToken + '.' + ext
                                return (
                                  <div
                                    key={ext}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <a
                                      className="text-(--mint-11) hover:underline"
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      {label} ↗
                                    </a>
                                    <button
                                      type="button"
                                      aria-label={'Copy ' + label + ' URL'}
                                      onClick={() => copyText(url, label + ' URL copied.')}
                                    >
                                      <Copy size={13} />
                                      Copy URL
                                    </button>
                                  </div>
                                )
                              })}
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm('Invalidate all three previous feed URLs?'))
                                      action(id, 'rotate-feed')
                                  }}
                                >
                                  Rotate links
                                </button>
                                {!config.feedOnly && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (confirm('Disable all three feed URLs?'))
                                        action(id, 'disable-feed')
                                    }}
                                  >
                                    Disable links
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                          {pauseReason === 'failure' && !deleteAt && (
                            <small>
                              Paused after a delivery error. Check the destination and resume.
                            </small>
                          )}
                          {deleteAt && (
                            <small className="text-(--amber-11)!">
                              {pauseReason === 'recipient'
                                ? 'Recipient unsubscribed. Edit and verify to restart. '
                                : pauseReason === 'manual'
                                  ? 'Paused by you. '
                                  : status === 'pending'
                                    ? 'Awaiting verification. '
                                    : pauseReason === 'failure'
                                      ? 'Paused after failed deliveries. '
                                      : 'Delivery failing. '}
                              Scheduled for removal on {new Date(deleteAt).toLocaleString()}.
                            </small>
                          )}
                          {!config.feedOnly && stats && status !== 'pending' && (
                            <div className="grid grid-cols-3 gap-2 bg-(--slate-3) rounded-lg py-2 text-center">
                              {Object.entries({
                                Delivered: stats.delivered,
                                Queued: stats.pending,
                                Failed: stats.failed
                              }).map(([name, count]) => (
                                <div key={name} className="grid">
                                  <strong className="text-base tabular-nums">{count}</strong>
                                  <small>{name}</small>
                                </div>
                              ))}
                            </div>
                          )}
                          {status === 'pending' ? (
                            <>
                              <label>
                                Verification code sent to your webhook
                                <input
                                  className="tracking-[.25em] font-mono! text-lg"
                                  autoComplete="one-time-code"
                                  maxLength={6}
                                  inputMode="numeric"
                                  placeholder="Six-digit code"
                                  value={expanded === id ? code : ''}
                                  onChange={(e) => {
                                    expand(id)
                                    setCode(e.target.value)
                                  }}
                                />
                              </label>
                              {props.demo && host === '127.0.0.1' && (
                                <a
                                  href="http://127.0.0.1:4319/inbox"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  Open local inbox ↗
                                </a>
                              )}
                              <button
                                type="button"
                                className="primary"
                                disabled={expanded !== id || !/^\d{6}$/.test(code)}
                                onClick={() => action(id, 'verify', { code })}
                              >
                                Verify
                              </button>
                            </>
                          ) : (
                            <div className="flex gap-2 flex-wrap [&_button]:px-2! [&_button]:text-xs">
                              <button
                                type="button"
                                onClick={() => setEdit({ id, status, config, host, deliveries })}
                              >
                                <Pencil size={14} />
                                Edit
                              </button>

                              {!config.feedOnly && status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    expand(id)
                                    action(id, 'test')
                                  }}
                                >
                                  <Send size={14} />
                                  Test webhook
                                </button>
                              )}
                              {status !== 'stopped' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    action(id, status === 'active' ? 'pause' : 'resume')
                                  }
                                >
                                  {status === 'active' ? (
                                    <>
                                      <Pause size={14} />
                                      Pause
                                    </>
                                  ) : (
                                    <>
                                      <Play size={14} />
                                      Resume
                                    </>
                                  )}
                                </button>
                              )}
                              {!config.feedOnly && (
                                <button
                                  type="button"
                                  aria-expanded={expanded === id}
                                  onClick={() => expand(expanded === id ? '' : id)}
                                >
                                  <History size={14} />
                                  History ({deliveries.length})
                                </button>
                              )}
                            </div>
                          )}
                          {!config.feedOnly &&
                            expanded === id &&
                            status !== 'pending' &&
                            !deliveries.length && <small>No deliveries yet.</small>}
                          {expanded === id &&
                            deliveries.map((d) => (
                              <div
                                key={d.id}
                                className="flex gap-2 items-center flex-wrap [border-top:1px_solid_var(--slate-5)] pt-2 motion-safe:animate-overlay-enter"
                              >
                                <strong>
                                  {d.status} {d.code || ''}
                                </strong>
                                <small>
                                  {new Date(d.attempted ?? d.created).toLocaleString()} ·{' '}
                                  {d.duration} ms · {d.attempts}{' '}
                                  {d.attempts === 1 ? 'attempt' : 'attempts'}
                                  {(d.status === 'failed' ||
                                    (d.status === 'pending' && d.attempts > 0)) &&
                                    ' · ' + deliveryError(d.code)}
                                  {d.status === 'pending' &&
                                    d.attempts > 0 &&
                                    ' Retry after ' + new Date(d.due).toLocaleString()}
                                </small>
                                {status === 'active' && d.status === 'failed' && (
                                  <button
                                    type="button"
                                    onClick={() => action(id, 'retry', { delivery: d.id })}
                                  >
                                    Retry
                                  </button>
                                )}
                              </div>
                            ))}
                          <details>
                            <summary>
                              <Ellipsis size={17} />
                              More actions <ChevronDown className="ml-auto" size={14} />
                            </summary>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {status === 'active' && !feedToken && (
                                <button type="button" onClick={() => action(id, 'rotate-feed')}>
                                  <Rss size={15} />
                                  Enable personal feed
                                </button>
                              )}
                              {status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => setEdit({ id, status, config, host, deliveries })}
                                >
                                  <Pencil size={14} />
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setCopy({ ...config, name: config.name + ' copy' })
                                  setHosted(false)
                                  setEdit(null)
                                }}
                              >
                                <Copy size={14} />
                                Duplicate
                              </button>

                              <button type="button" onClick={() => backup(id)}>
                                Export connection
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    confirm(
                                      'Remove this key from this browser? Deliveries continue. Save your backup first.'
                                    )
                                  )
                                    void run(async () => {
                                      await api(id, 'forget', {})
                                      remember(id)
                                      setRecovery('')
                                      setProof('')
                                      setEndpoint('')
                                      setRequested(false)
                                      notify(
                                        'Forgotten on this device. Server settings are unchanged.',
                                        'success'
                                      )
                                    })
                                }}
                              >
                                Forget on this device
                              </button>
                              <ShareRecipe
                                config={config}
                                copy={(url) => copyText(url, 'Recipe link copied.')}
                              />
                            </div>
                          </details>
                          <details>
                            <summary>
                              <ShieldCheck size={16} />
                              Access &amp; recovery
                              <ChevronDown className="ml-auto motion-safe:transition" size={14} />
                            </summary>
                            <div className="mt-3 flex gap-2 flex-wrap">
                              <SecurityTools
                                id={id}
                                recoverable={!config.feedOnly && config.provider !== 'Telegram'}
                                run={run}
                              />
                              <button type="button" onClick={() => copyLink(id)}>
                                <Link2 size={14} />
                                Copy pairing link
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm('Invalidate all previous recovery links?'))
                                    action(id, 'rotate')
                                }}
                              >
                                <KeyRound size={14} />
                                Rotate key
                              </button>
                              <button
                                type="button"
                                className="text-(--amber-11)"
                                onClick={() => {
                                  if (confirm('Delete this connection and its history?'))
                                    void run(async () => {
                                      await api(id, '', undefined, 'DELETE')
                                      remember(id)
                                    })
                                }}
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          </details>
                        </section>
                      )
                    })}
                    {items.length > 0 && (
                      <small>
                        Hosted · Save your recovery file before closing this tab. Pairing links
                        expire after five minutes.
                      </small>
                    )}
                    {items.length > 0 && (
                      <button type="button" onClick={() => backup()}>
                        <Download size={15} />
                        Download private recovery backup
                      </button>
                    )}
                  </>
                )}
                {tab === 'Import' && (
                  <>
                    <BackupImport restore={restore} />
                    <details>
                      <summary>
                        <KeyRound size={16} />
                        Recover with webhook
                        <ChevronDown className="ml-auto motion-safe:transition" size={15} />
                      </summary>
                      <div className="grid gap-3 mt-3">
                        <label>
                          Only previously enabled, private webhook receivers can recover access.
                          Original webhook URL
                          <input
                            type="password"
                            autoComplete="off"
                            value={endpoint}
                            onChange={(e) => {
                              setEndpoint(e.target.value)
                              setRequested(false)
                              setProof('')
                            }}
                          />
                        </label>
                        {requested && (
                          <>
                            <small>
                              Check the webhook for a recovery code. Each matching connection gets
                              its own code, valid for 10 minutes. Recovery replaces the previous
                              management key.
                            </small>
                            {props.demo && endpoint === 'http://127.0.0.1:4319/inbox' && (
                              <a
                                href={endpoint}
                                target="_blank"
                                rel="noreferrer"
                                className="underline"
                              >
                                Open local inbox ↗
                              </a>
                            )}
                            <label>
                              Recovery code
                              <input
                                type="password"
                                autoComplete="off"
                                value={proof}
                                onChange={(e) => setProof(e.target.value.trim())}
                              />
                            </label>
                            <button
                              type="button"
                              disabled={!proof}
                              className="primary"
                              onClick={() =>
                                run(async () => {
                                  const result = await api('recover', '', {
                                    url: endpoint,
                                    code: proof
                                  })
                                  remember(result.id, result.token)
                                  setProof('')
                                  setEndpoint('')
                                  setRequested(false)
                                  setTab('My connections')
                                  setMessage('Access restored. Download a new recovery backup.')
                                })
                              }
                            >
                              Recover connection
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={!endpoint}
                          onClick={() =>
                            run(async () => {
                              await api('recover', '', { url: endpoint })
                              setRequested(true)
                              setProof('')
                            })
                          }
                        >
                          {requested ? 'Resend code' : 'Send recovery code'}
                        </button>
                      </div>
                    </details>
                    <details open={!!recovery}>
                      <summary>
                        <Import size={16} />
                        Import connection
                        <ChevronDown className="ml-auto motion-safe:transition" size={15} />
                      </summary>
                      <div className="grid gap-2 mt-3">
                        <input
                          type="password"
                          placeholder="Pairing link or ID.key"
                          value={recovery}
                          onChange={(e) => setRecovery(e.target.value)}
                        />
                        <input
                          type="password"
                          placeholder="Lost passkey? Optional backup code"
                          value={proof}
                          onChange={(e) => setProof(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            run(async () => {
                              if (recovery.includes('#pair=')) {
                                const [id, code] = recovery
                                  .trim()
                                  .split('#pair=')
                                  .at(-1)!
                                  .split('.')
                                if (!/^[a-f0-9-]{36}$/.test(id) || !/^[a-f0-9]{64}$/.test(code))
                                  throw Error('Invalid pairing link')
                                await api(id, 'pair-login', { code })
                                remember(id, 'session')
                                setRecovery('')
                                setTab('My connections')
                                return
                              }
                              const [id, token] = recovery
                                .trim()
                                .split('#connection=')
                                .at(-1)!
                                .split('.')
                              if (!/^[a-f0-9-]{36}$/.test(id) || !/^[a-f0-9]{64}$/.test(token))
                                throw Error('Invalid recovery link')
                              const backup = proof.trim()
                              if (backup && /^[a-f0-9]{64}$/.test(backup)) {
                                const result = await api(id, 'backup-login', {
                                  key: token,
                                  code: backup
                                })
                                remember(id, result.token)
                                setProof('')
                              } else {
                                await api(id, '', undefined, 'GET', token)
                                remember(id, token)
                              }
                              setRecovery('')
                              setTab('My connections')
                              notify('Connection imported.', 'success')
                            })
                          }
                        >
                          Import
                        </button>
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
          </fieldset>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
