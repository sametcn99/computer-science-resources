import { Wordmark, brandText } from './wordmark'
import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  HardDriveUpload,
  Download,
  FileJson,
  FileText,
  FolderUp,
  LockKeyhole,
  X
} from 'lucide-react'
import { usePreferences, migrateSaved } from './store'
import { useReader } from './rss/state'
import type { Post } from '../../shared/rss/posts'
import { redistribute } from '../../shared/rss/posts'
import { bookmarks, BackupError, contents } from './profile/backup'
import { prepare, restore } from './profile/restore'
import { notify } from './notice'

export function parseBackup(text: string) {
  const data = bookmarks.parse(JSON.parse(text))
  return {
    resources: migrateSaved(data.resources),
    posts: [...new Map<string, Post>(data.posts.map((row: Post) => [row.url, row])).values()]
  }
}

function plain(value: string) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\[\]*_`])/g, '\\$1')
}
function markdown(title: string, url: string) {
  return '- [' + plain(title) + '](<' + new URL(url).href + '>)'
}
function items(count: number, noun: string) {
  return count.toLocaleString('en') + ' ' + noun + (count === 1 ? '' : 's')
}

type TransferProps = { onMerged?: () => void }
export function Transfer({ onMerged }: TransferProps) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next && !useReader.persist?.hasHydrated()) useReader.persist?.rehydrate()
        setOpen(next)
      }}
    >
      <Dialog.Trigger
        className="gap-2 h-9 px-3 rounded-lg text-[13px] font-medium text-(--soft) hover:text-(--slate-12)
          hover:bg-(--slate-4) border border-solid border-(--slate-6) [&_svg]:size-4 max-[540px]:px-2 max-[380px]:size-9 max-[380px]:px-0"
        aria-label="Import & export"
        title="Import & export"
      >
        <HardDriveUpload aria-hidden="true" className="min-[380px]:max-[540px]:hidden" />
        <span className="max-[540px]:hidden">Import &amp; export</span>
        <span className="min-[540px]:hidden max-[380px]:hidden">Backups</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/65 motion-safe:animate-overlay-enter" />
        <Dialog.Content
          className="fixed z-31 inset-0 m-auto h-fit max-h-[calc(100dvh-32px)] max-700:max-h-mobile-dialog w-[min(460px,calc(100vw-24px))]
          overflow-y-auto overscroll-contain rounded-2xl border border-solid border-(--slate-6) bg-(--slate-2)
          text-(--slate-12) shadow-2xl motion-safe:animate-panel-enter [--panel-offset-y:8px] [--panel-start-opacity:0]"
        >
          <BackupPanel close={() => setOpen(false)} onMerged={onMerged} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function BackupPanel({ close, onMerged }: TransferProps & { close: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const choose = useRef<HTMLButtonElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [dragging, setDragging] = useState(false)
  const [reading, setReading] = useState(false)
  const { saved, snapshots } = usePreferences()
  const articles = useReader((s) => s.saved)
  const [pending, setPending] = useState<ReturnType<typeof parseBackup> & { name: string }>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (pending) cancel.current?.focus()
  }, [pending])
  function download(json: boolean) {
    const posts = articles.map(redistribute)
    const text = json
      ? JSON.stringify({ version: 1, resources: saved, posts }, null, 2)
      : [
          '# Saved resources',
          ...saved.map((url) => markdown(snapshots[url]?.row.name ?? url, url)),
          '## RSS',
          ...posts.map(
            (row) =>
              markdown(row.title, row.url) +
              ' · ' +
              plain(row.source.name) +
              '\n  ' +
              plain(row.summary)
          )
        ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([text], { type: json ? 'application/json' : 'text/markdown' })
    )
    a.download = 'csbuddy.' + (json ? 'json' : 'md')
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const known = new Set(saved)
  const knownPosts = new Set(articles.map((post) => post.url))
  const resources = pending?.resources.filter((url) => !known.has(url)) ?? []
  const posts = pending?.posts.filter((row) => !knownPosts.has(row.url)) ?? []
  const added = resources.length + posts.length
  const skipped = pending ? pending.resources.length + pending.posts.length - added : 0
  const empty = !saved.length && !articles.length

  async function preview(files: FileList | null) {
    if (!files?.length || reading) return
    setError('')
    if (files.length !== 1 || files[0].size > 5000000) {
      setError('Choose one JSON backup up to 5 MB.')
      return
    }
    const file = files[0]
    setReading(true)
    try {
      setPending({ name: file.name, ...parseBackup(await file.text()) })
    } catch {
      setError('Choose a v1 bookmark file. For a full backup, use Profile → Import & export.')
    } finally {
      setReading(false)
    }
  }

  async function merge() {
    if (reading) return
    setReading(true)
    try {
      const before = prepare()
      if (before.file.format === 'csbuddy-damaged')
        throw new BackupError('Recover your library in Profile before merging bookmarks.')
      const current = contents(before.file)
      await restore(
        {
          ...current,
          resources: [...saved, ...resources],
          reader: { ...current.reader, saved: [...articles, ...posts] }
        },
        before
      )
      onMerged?.()
      close()
      notify('Added ' + items(added, 'item') + ' to this browser.', 'success')
    } catch (e) {
      setError(
        e instanceof BackupError
          ? e.message
          : 'Could not merge bookmarks. Check the backup and storage.'
      )
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="p-6 max-[540px]:p-4 text-[13px] text-(--soft)">
      <div className="flex justify-between items-start gap-2">
        <div>
          <Dialog.Title className="text-(--slate-12) text-[20px] tracking-[-0.5px] font-semibold">
            Import &amp; export
          </Dialog.Title>
          <Dialog.Description className="mt-1">
            {empty
              ? brandText('Restore saved items from a CSBuddy backup.')
              : items(saved.length, 'resource') + ' · ' + items(articles.length, 'saved article')}
          </Dialog.Description>
        </div>
        <Dialog.Close
          aria-label="Close"
          className="size-9 -mt-1 -mr-1 shrink-0 rounded-lg hover:bg-(--slate-4) hover:text-(--slate-12)"
        >
          <X aria-hidden="true" />
        </Dialog.Close>
      </div>
      {!onMerged && (
        <Dialog.Close asChild>
          <a href="/profile#transfer" className="mt-4 text-(--accent) hover:underline">
            Full profile backup with settings and history →
          </a>
        </Dialog.Close>
      )}
      {!empty && !pending && (
        <div className="mt-5 grid gap-2">
          <h3 className="text-(--slate-12) text-[14px] font-semibold">Export</h3>
          {[
            {
              name: 'JSON',
              detail: 'Bookmarks only · JSON v1',
              icon: FileJson,
              tone: 'bg-(--mint-3) text-(--mint-11)'
            },
            {
              name: 'Markdown',
              detail: 'Use links in your notes',
              icon: FileText,
              tone: 'bg-(--violet-3) text-(--violet-11)'
            }
          ].map(({ name, detail, icon: Icon, tone }) => (
            <button
              key={name}
              type="button"
              aria-label={'Export ' + name}
              onClick={() => download(name === 'JSON')}
              className="group gap-3 p-3 text-left rounded-xl border border-solid border-(--slate-6) bg-(--slate-3)
                hover:bg-(--slate-4) hover:border-(--slate-8)"
            >
              <span className={'grid place-items-center size-9 shrink-0 rounded-lg ' + tone}>
                <Icon aria-hidden="true" />
              </span>
              <span className="flex-1">
                <strong className="block text-(--slate-12) font-semibold">{name}</strong>
                <span className="text-[12px]">{brandText(detail)}</span>
              </span>
              <Download aria-hidden="true" className="group-hover:text-(--accent)" />
            </button>
          ))}
        </div>
      )}
      <div className="mt-5">
        {!empty && !pending && (
          <h3 className="text-(--slate-12) text-[14px] font-semibold mb-2">Import</h3>
        )}
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Import JSON"
          onChange={(event) => {
            void preview(event.currentTarget.files)
            event.currentTarget.value = ''
          }}
        />
        {pending ? (
          <div>
            <div role="status" className="rounded-xl bg-(--slate-3) p-4 grid gap-2">
              <strong className="flex items-center gap-2 text-(--slate-12) font-semibold">
                <FileJson aria-hidden="true" className="text-(--accent)" />
                <span className="wrap-anywhere min-w-0">{pending.name}</span>
              </strong>
              <p>
                {added
                  ? 'Add ' +
                    items(resources.length, 'resource') +
                    ' and ' +
                    items(posts.length, 'article') +
                    '.'
                  : 'All items are already saved or the backup is empty.'}
              </p>
              {skipped > 0 && added > 0 && <p>{items(skipped, 'duplicate')} will be skipped.</p>}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                ref={cancel}
                disabled={reading}
                className="px-4 h-10 rounded-lg hover:bg-(--slate-4)"
                onClick={() => {
                  setPending(undefined)
                  setError('')
                  requestAnimationFrame(() => choose.current?.focus())
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="px-5 h-10 font-semibold rounded-lg bg-(--accent) text-(--mint-1)
                hover:bg-(--mint-10) disabled:opacity-40 disabled:cursor-default"
                disabled={!added || reading}
                onClick={merge}
              >
                Merge
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button
              type="button"
              ref={choose}
              disabled={reading}
              data-dragging={dragging}
              onClick={() => input.current?.click()}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                void preview(event.dataTransfer.files)
              }}
              className="w-full flex-col py-5 px-3 gap-1 rounded-xl border border-dashed border-(--slate-8)
                hover:border-(--mint-8) hover:bg-(--mint-2) data-[dragging=true]:bg-(--mint-3) data-[dragging=true]:border-(--accent)
                [&>*]:pointer-events-none"
            >
              <FolderUp className="size-6 mb-1 text-(--accent)" aria-hidden="true" />
              <span className="text-(--slate-12) font-medium">
                {reading ? (
                  'Reading backup…'
                ) : dragging ? (
                  'Drop to preview'
                ) : (
                  <>
                    <span className="text-(--accent)">Choose JSON file</span>
                    <span className="[@media(pointer:coarse)]:hidden"> or drop it here</span>
                  </>
                )}
              </span>
              <span className="text-[12px]">
                <Wordmark /> backup · Up to 5 MB
              </span>
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-(--amber-11)">
            {brandText(error)}
          </p>
        )}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[12px]">
        <LockKeyhole aria-hidden="true" className="size-[14px] mt-0.5" />
        <span>Files stay on this device. Backups exclude searches and read history.</span>
      </p>
    </div>
  )
}
