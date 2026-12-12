import { Wordmark } from '../wordmark'
import { useRef, useState } from 'react'
import { Check, Copy, Download, Send, ShieldCheck, Upload, Share2 } from 'lucide-react'
import type { Connection, Config } from '../../../shared/connections'
import { encodeRecipe } from '../../../shared/connection-transfer'
import { health } from '../../../shared/delivery-status'

export function downloadBackup(connections: Record<string, string>) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, connections }, null, 2)], { type: 'application/json' })
  )
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'csbuddy-recovery.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function BackupImport({ restore }: { restore: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div className="grid gap-3">
      <button
        type="button"
        className="flex-col p-6! border-dashed! border-(--mint-8)! rounded-xl!"
        aria-pressed={over}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          const file = e.dataTransfer.files[0]
          if (file) restore(file)
        }}
        onClick={() => input.current?.click()}
      >
        <Upload size={23} className="text-(--mint-11)" />
        Import backup
        <small>Drop a JSON backup here or choose a file</small>
      </button>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label="Private recovery backup"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) restore(file)
        }}
      />
      <small>
        Each key is checked with this <Wordmark /> server. Existing connections stay on this device.
        Only use backups you trust.
      </small>
    </div>
  )
}

export function ShareRecipe({ config, copy }: { config: Config; copy: (url: string) => void }) {
  const [show, setShow] = useState(false)
  let encoded = ''
  if (show)
    try {
      encoded = encodeRecipe(config)
    } catch {}
  return (
    <div className="grid gap-2 w-full">
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)}>
        <Share2 size={14} />
        Share recipe
      </button>
      {show &&
        (encoded ? (
          <>
            <small>
              Review these public settings before sharing. Filters and source URLs will be visible.
              Credentials, destination, custom templates and private feed links are excluded.
            </small>
            <pre className="max-h-40 overflow-auto text-xs whitespace-pre-wrap wrap-anywhere">
              {JSON.stringify(JSON.parse(decodeURIComponent(encoded)), null, 2)}
            </pre>
            <button type="button" onClick={() => copy(location.origin + '/rss#recipe=' + encoded)}>
              Copy recipe link
            </button>
          </>
        ) : (
          <small>Cannot share these settings. Check the filters or select fewer sources.</small>
        ))}
    </div>
  )
}

export function Success({
  item,
  copy,
  backup,
  test,
  done
}: {
  item: Connection
  copy: () => void
  backup: () => void
  test: () => void
  done: () => void
}) {
  return (
    <div className="grid gap-4 text-center py-4">
      <div className="mx-auto rounded-full p-4 bg-(--mint-3) text-(--mint-11)">
        <Check size={30} />
      </div>
      <strong className="text-xl">Connection active</strong>
      <span className="wrap-anywhere">{item.config.name}</span>
      <div className="rounded-xl bg-(--slate-1) p-4 grid gap-3 text-left">
        <strong className="flex gap-2 items-center">
          <ShieldCheck size={18} className="text-(--mint-11)" />
          Save your recovery link
        </strong>
        <small>
          Anyone with this private link can manage or delete this connection. Save it before
          clearing your browser data.{' '}
          {item.config.feedOnly || item.config.provider === 'Telegram'
            ? 'Webhook recovery is unavailable for this destination.'
            : ''}
        </small>
        <button type="button" className="primary" onClick={copy}>
          <Copy size={15} />
          Copy recovery link
        </button>
        <button type="button" onClick={backup}>
          <Download size={15} />
          Download backup
        </button>
      </div>
      <div className="flex gap-2 justify-center">
        {!item.config.feedOnly && (
          <button type="button" onClick={test}>
            <Send size={14} />
            Test webhook
          </button>
        )}
        <button className="primary" type="button" onClick={done}>
          Done
        </button>
      </div>
    </div>
  )
}
export function Health({ item }: { item: Connection }) {
  const state = health(item)
  const color =
    state === 'Healthy' || state === 'Active'
      ? 'bg-(--mint-3) text-(--mint-11)'
      : state === 'Failed'
        ? 'bg-red-500/10 text-red-400'
        : state === 'Idle'
          ? 'bg-purple-500/10 text-purple-300'
          : state === 'Degraded'
            ? 'bg-(--amber-3) text-(--amber-11)'
            : state === 'pending' || state === 'Queued'
              ? 'bg-sky-400/10 text-sky-400'
              : 'bg-(--slate-4) text-(--soft)'
  return (
    <span
      className={
        'self-start flex items-center gap-1.5 px-2 py-1 rounded-full text-xs capitalize ' + color
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {state}
    </span>
  )
}
export function lastAttempt(at: number) {
  const s = Math.max(0, Math.floor((Date.now() - at) / 1000))
  return s < 60
    ? 'just now'
    : s < 3600
      ? Math.floor(s / 60) + ' min ago'
      : s < 86400
        ? Math.floor(s / 3600) + ' hr ago'
        : Math.floor(s / 86400) + ' d ago'
}
