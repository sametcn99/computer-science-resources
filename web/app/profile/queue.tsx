'use client'

import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  GripVertical,
  ListEnd,
  ListPlus,
  ListStart,
  Trash2,
  X
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import type { Post } from '../../../shared/rss/posts'
import { articleIdentity } from '../../../shared/rss/links'
import { countAction, autoReadOnOpen } from '../discovery/device'
import { enabled } from '../discovery/features'
import { notify } from '../notice'
import { track, opened } from '../start/activity'
import { reportArticle } from '../rss/events'
import { useReader } from '../rss/state'
import type { Queued } from './local'
import { change, loadProfile, useProfile } from './state'
import { Panel } from './panel'
import { prepareOfflineReader } from './browser'

export type ArticleRef = Pick<
  Post,
  'url' | 'title' | 'articleId' | 'expiresAt' | 'publisherUrl'
> & { source: { name: string } }
export function queueEntry(post: ArticleRef, queuedAt = Date.now()): Queued {
  return {
    url: post.url,
    title: post.title.slice(0, 4096) || post.url,
    publisher: post.source.name.slice(0, 500),
    queuedAt,
    ...(post.publisherUrl ? { publisherUrl: post.publisherUrl } : {}),
    ...(post.articleId ? { articleId: post.articleId } : {}),
    ...(post.expiresAt ? { expiresAt: post.expiresAt } : {})
  }
}
export function place(queue: Queued[], item: Queued, at: number) {
  const key = articleIdentity(item.url)
  const next = queue.filter((row) => articleIdentity(row.url) !== key)
  next.splice(Math.max(0, at), 0, item)
  return next
}

// Serialize edits across tabs when possible. Re-read before applying URL-based
// operations so an old index never moves a different article.
async function updateQueue(edit: (rows: Queued[]) => Queued[] | undefined) {
  function run() {
    loadProfile()
    const { prefs, failed } = useProfile.getState()
    if (failed) return false
    const queue = edit(prefs.queue)
    return !!queue && change({ ...prefs, queue })
  }
  try {
    return navigator.locks ? await navigator.locks.request('csbuddy-queue', run) : run()
  } catch {
    notify('Could not access the reading queue.', 'error')
    return false
  }
}
export async function enqueue(post: ArticleRef, first = false, move = false) {
  const item = queueEntry(post)
  let repeated = false
  const ok = await updateQueue((rows) => {
    const previous = rows.find((row) => articleIdentity(row.url) === articleIdentity(item.url))
    if (previous && !move) {
      repeated = true
      return
    }
    return place(rows, previous ?? item, first ? 0 : rows.length)
  })
  if (repeated) notify('Already queued. Choose Queue next or Queue last to move it.')
  if (ok) {
    void prepareOfflineReader()
    notify(first ? 'Queued next' : 'Queued last', 'success')
  }
  return ok
}

function remove(url: string, done: boolean) {
  let item: Queued | undefined
  let at = 0
  void updateQueue((rows) => {
    at = rows.findIndex((row) => row.url === url)
    item = rows[at]
    if (item) return rows.filter((row) => row.url !== url)
  }).then((ok) => {
    if (!ok || !item) return
    const previous = item
    if (done) countAction('queue_done')
    const undoDone = done ? track('done', [url]) : undefined
    notify(
      done ? 'Finished reading' : 'Removed from queue',
      () => {
        void updateQueue((rows) =>
          rows.some((row) => articleIdentity(row.url) === articleIdentity(previous.url))
            ? undefined
            : place(rows, previous, at)
        ).then((restored) => {
          if (restored) undoDone?.()
        })
      },
      'queue:' + url
    )
  })
}
function move(url: string, target: string) {
  void updateQueue((rows) => {
    const item = rows.find((row) => row.url === url)
    const at = rows.findIndex((row) => row.url === target)
    if (item && at >= 0) return place(rows, item, at)
  })
}

const indexes = new WeakMap<Queued[], Map<string, Queued>>()
function byIdentity(rows: Queued[]) {
  let index = indexes.get(rows)
  if (!index) {
    index = new Map(rows.map((row) => [articleIdentity(row.url), row]))
    indexes.set(rows, index)
  }
  return index
}
export function QueueButton({ post, label = false }: { post: ArticleRef; label?: boolean }) {
  const match = useProfile((s) => byIdentity(s.prefs.queue).get(articleIdentity(post.url)))
  const queued = !!match
  const [open, setOpen] = useState(false)
  if (!enabled('queue')) return null
  const title = queued ? 'Move in reading queue' : 'Add to reading queue'
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        data-queue=""
        aria-label={title + ' — ' + post.title}
        title={title}
        className="mini relative z-1 inline-flex gap-2 items-center min-h-8 min-w-8 rounded-lg hover:text-(--accent) data-[queued=true]:text-(--accent)"
        data-queued={queued}
      >
        {queued ? <Check /> : <ListPlus />}
        {label && (queued ? 'Queued' : 'Queue')}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-41 max-h-[88dvh] w-[min(400px,92vw)] -translate-1/2 overflow-y-auto rounded-2xl border border-solid border-(--slate-7) bg-(--slate-2) p-5 shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold">
              {queued ? 'Move in queue' : 'Reading queue'}
            </Dialog.Title>
            <Dialog.Close className="size-9" aria-label="Close queue">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-1 mb-4 text-sm wrap-anywhere text-(--soft)">
            {post.title}
          </Dialog.Description>
          <div className="grid gap-2 [&_button]:gap-2 [&_button]:justify-start [&_button]:rounded-xl [&_button]:p-3 [&_button]:bg-(--slate-3) [&_button:hover]:bg-(--mint-4)">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void enqueue(post, true, true)
              }}
            >
              <ListStart /> Queue next
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void enqueue(post, false, true)
              }}
            >
              <ListEnd /> Queue last
            </button>
            {queued && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  remove(match.url, false)
                }}
              >
                <Trash2 /> Remove from queue
              </button>
            )}
          </div>
          <Dialog.Close asChild>
            <a className="mt-4 text-sm text-(--mint-11)" href="/profile#queue">
              View reading queue <ArrowUpRight />
            </a>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type Readable = Pick<Queued, 'url' | 'articleId' | 'expiresAt' | 'publisherUrl'> & {
  title?: string
  publisher?: string
  source?: { name: string }
}
export function openReadingItem(item: Readable) {
  if (item.title)
    opened(item.title, item.publisherUrl ?? item.url, item.source?.name ?? item.publisher ?? '')
  if (autoReadOnOpen()) useReader.getState().mark([item.url], true)
  if (item.articleId && (item.expiresAt ?? 0) > Date.now())
    void reportArticle(item.articleId, 'reader')
}

export function ReadingLink({
  item,
  children,
  className,
  random = false
}: {
  random?: boolean
  item: Readable
  children: ReactNode
  className?: string
}) {
  function open() {
    if (random) countAction('random_open')
    openReadingItem(item)
  }
  return (
    <a
      href={item.publisherUrl ?? item.url}
      target="_blank"
      rel="noreferrer"
      className={className}
      onClick={open}
      onAuxClick={(e) => {
        if (e.button === 1) open()
      }}
    >
      {children}
    </a>
  )
}
export function ReadingQueue() {
  const rows = useProfile((s) => s.prefs.queue)
  const drag = useRef<string | null>(null)
  return (
    <Panel title="Reading queue" icon={ListEnd}>
      {rows.length === 0 ? (
        <div className="grid gap-3 py-6">
          <p className="text-(--soft)">
            Choose Queue next or Queue last on any RSS article. Bookmarks stay separate.
          </p>
          <a className="text-(--mint-11)" href="/rss">
            Find an article <ArrowUpRight />
          </a>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="hint">
              Open an article to read it. Choose Done to clear it from this list.
            </p>
            <ReadingLink
              item={rows[0]}
              className="shrink-0 rounded-lg bg-(--mint-4) text-(--mint-11) p-3 gap-2"
            >
              Open next article <ArrowUpRight />
            </ReadingLink>
          </div>
          <ol className="list-none p-0">
            {rows.map((row, i) => (
              <li
                key={row.url}
                data-queued-url={row.url}
                onDragOver={(e) => {
                  if (drag.current) e.preventDefault()
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag.current) move(drag.current, row.url)
                  drag.current = null
                }}
                className="flex flex-wrap items-center gap-3 [border-top:1px_solid_var(--line)] py-4"
              >
                <span
                  aria-hidden="true"
                  draggable="true"
                  onDragStart={(e) => {
                    drag.current = row.url
                    e.dataTransfer.setData('text/plain', row.title)
                  }}
                  onDragEnd={() => {
                    drag.current = null
                  }}
                  className="flex cursor-grab items-center text-(--soft) gap-1 tabular-nums"
                >
                  <GripVertical />
                  {i + 1}
                </span>
                <div className="flex-1 min-w-[min(100%,180px)] wrap-anywhere">
                  <ReadingLink item={row} className="font-semibold hover:text-(--mint-11)">
                    {row.title}
                  </ReadingLink>
                  <span className="text-xs text-(--soft)">
                    {row.publisher} · Queued {new Date(row.queuedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="tools">
                  <button
                    type="button"
                    disabled={i === 0}
                    aria-label={'Move up — ' + row.title}
                    onClick={() => move(row.url, rows[i - 1].url)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    disabled={i === rows.length - 1}
                    aria-label={'Move down — ' + row.title}
                    onClick={() => move(row.url, rows[i + 1].url)}
                  >
                    <ArrowDown />
                  </button>
                  <button type="button" onClick={() => remove(row.url, true)}>
                    <Check /> Done
                  </button>
                  <button
                    type="button"
                    aria-label={'Remove from queue — ' + row.title}
                    onClick={() => remove(row.url, false)}
                  >
                    <Trash2 />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </Panel>
  )
}
