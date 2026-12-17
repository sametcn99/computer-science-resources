'use client'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowLeftRight, Check, FolderCheck, FolderPlus, PencilLine, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { notify } from '../notice'
import type { Entry } from '../shared'
import { reportLink } from '../issue-links'
import { deriveFacets } from '../../../shared/resource-facets'
import type { Post } from '../../../shared/rss/posts'
import { change, useProfile } from './state'
import { toggle, type Reference, type Settings } from './local'

export function reference(row: Entry, labels?: string[]): Reference {
  return {
    kind: 'resource',
    name: row.name,
    slug: row.canonicalSlug ?? row.slug,
    url: row.url,
    price: row.price,
    topic: row.subtopic ?? row.topic,
    labels: labels ?? row.labels ?? deriveFacets(row),
    checked: row.accessCheck?.date
  }
}
export function articleReference(post: Post): Reference {
  return {
    kind: 'post',
    name: post.title.slice(0, 4096) || post.url,
    url: post.url,
    topic: post.source.name
  }
}
export function withMemberships(prefs: Settings, ref: Reference, names: string[]): Settings {
  const collections = prefs.collections.map((c) => {
    const selected = names.includes(c.name)
    return selected === c.urls.includes(ref.url) ? c : { ...c, urls: toggle(c.urls, ref.url) }
  })
  for (const name of names)
    if (!collections.some((c) => c.name === name)) collections.push({ name, urls: [ref.url] })
  return { ...prefs, collections, items: { ...prefs.items, [ref.url]: ref } }
}
const input =
  'bg-(--slate-1) min-w-0 rounded-xl px-3 py-2.5 text-sm border border-solid border-(--slate-6) text-(--slate-12) placeholder:text-(--soft)'
const tool =
  'inline-flex gap-2 items-center text-[13px] font-medium min-h-10 px-3 border border-solid border-(--slate-6) hover:border-(--mint-7) rounded-xl hover:bg-(--slate-4) aria-pressed:text-(--accent) aria-pressed:bg-(--mint-3) disabled:opacity-50'

function Editor({ item, close }: { item: Reference; close: () => void }) {
  const [original] = useState(() => useProfile.getState().prefs)
  const [selected, setSelected] = useState(() =>
    original.collections.filter((c) => c.urls.includes(item.url)).map((c) => c.name)
  )
  const [added, setAdded] = useState<string[]>([])
  const [name, setName] = useState('')
  const [note, setNote] = useState(original.notes[item.url]?.body ?? '')
  const [compare, setCompare] = useState(original.compared.some((r) => r.url === item.url))
  const [error, setError] = useState('')
  const names = [...original.collections.map((c) => c.name), ...added]
  const title = name.trim()
  const duplicate = names.includes(title)
  function add() {
    if (!title || duplicate) return
    setSelected([...selected, title])
    setAdded([...added, title])
    setName('')
  }
  function commit() {
    const current = useProfile.getState().prefs
    if (JSON.stringify(original) !== JSON.stringify(current)) {
      setError('Your library changed. Copy your note and reopen this dialog.')
      return
    }
    const next = withMemberships(current, item, title ? [...selected, title] : selected)
    const notes = { ...current.notes }
    if (note.trim()) {
      if (notes[item.url]?.body !== note)
        notes[item.url] = { name: item.name, body: note, at: Date.now() }
    } else delete notes[item.url]
    const compared = current.compared.filter((r) => r.url !== item.url)
    if (compare)
      compared.splice(
        Math.max(
          0,
          current.compared.findIndex((r) => r.url === item.url)
        ),
        0,
        { ...item, kind: 'resource' }
      )
    if (!change({ ...next, notes, compared })) {
      setError('Could not save. Check the available space in this browser.')
      return
    }
    close()
    notify('Updated ' + item.name, 'success')
  }
  const full =
    !compare && original.compared.length >= 4 && !original.compared.some((r) => r.url === item.url)
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-30 bg-black/70 motion-safe:animate-overlay-enter" />
      <Dialog.Content className="fixed z-31 inset-0 m-auto w-[min(470px,calc(100vw-24px))] max-h-[calc(100dvh-28px)] h-fit overflow-y-auto overscroll-contain rounded-2xl p-5 bg-(--slate-2) text-(--slate-12) shadow-2xl border border-solid border-(--slate-6) wrap-anywhere">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <Dialog.Title className="font-semibold text-xl tracking-tight">Organize</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-(--soft)">
              {item.name}
            </Dialog.Description>
          </div>
          <Dialog.Close className="size-9 rounded-lg hover:bg-(--slate-4)" aria-label="Cancel">
            <X size={18} />
          </Dialog.Close>
        </div>
        <h3 className="text-sm font-medium mt-5 mb-2">Collections</h3>
        <div className="grid gap-1 max-h-44 overflow-y-auto">
          {names.map((n) => (
            <label
              key={n}
              className="flex items-center gap-3 rounded-lg cursor-pointer px-3 py-2.5 hover:bg-(--slate-3) has-checked:bg-(--mint-3) text-sm"
            >
              <input
                type="checkbox"
                className="size-4 accent-(--accent)"
                checked={selected.includes(n)}
                onChange={() => setSelected(toggle(selected, n))}
              />
              {n}
            </label>
          ))}
        </div>
        <form
          className="flex gap-2 mt-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input
            aria-label="New collection name"
            placeholder="New collection name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            className={input + ' flex-1'}
          />
          <button
            type="submit"
            className={tool}
            disabled={!title || duplicate}
            aria-label="Create and select collection"
          >
            <Plus size={16} />
          </button>
        </form>
        {duplicate && (
          <p role="alert" className="text-xs text-(--amber-11) mt-2">
            Choose a different name or select the existing collection.
          </p>
        )}
        <label className="grid gap-2 mt-5 text-sm">
          <span className="flex gap-2 items-center font-medium">
            <PencilLine size={15} />
            Private note
          </span>
          <textarea
            className={input + ' w-full resize-y min-h-24 font-sans'}
            placeholder="What do you want to remember?"
            value={note}
            maxLength={8000}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {item.kind === 'resource' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={tool}
              disabled={full}
              aria-pressed={compare}
              onClick={() => setCompare(!compare)}
            >
              <ArrowLeftRight size={15} />
              {full ? 'Comparison full' : compare ? 'In comparison' : 'Add to comparison'}
            </button>
            {!!original.compared.length && (
              <a className="text-xs text-(--accent) hover:underline" href="/profile#compare">
                Compare ({original.compared.length})
              </a>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm mt-3 text-(--amber-11)">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 mt-5 pt-4 [border-top:1px_solid_var(--line)]">
          {item.kind === 'resource' && item.slug ? (
            <a
              className="text-xs text-(--soft) hover:underline"
              href={reportLink(item.slug)}
              target="_blank"
              rel="noreferrer"
            >
              Report broken link ↗
            </a>
          ) : (
            <span className="text-xs text-(--soft)">This browser only</span>
          )}
          <button
            type="button"
            disabled={duplicate}
            onClick={commit}
            className="inline-flex shrink-0 gap-1.5 items-center rounded-xl px-4 min-h-10 font-semibold text-sm text-(--mint-1) bg-(--accent) hover:bg-(--mint-10) disabled:opacity-50"
          >
            <Check size={16} />
            Save changes
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}

export function Organize({ item, label = false }: { item: Reference; label?: boolean }) {
  const [open, setOpen] = useState(false)
  const active = useProfile(
    (s) =>
      !!s.prefs.notes[item.url] ||
      s.prefs.collections.some((c) => c.urls.includes(item.url)) ||
      s.prefs.compared.some((r) => r.url === item.url)
  )
  const ready = useProfile((s) => s.ready && !s.failed)
  const Icon = active ? FolderCheck : FolderPlus
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        disabled={!ready}
        aria-label={'Organize ' + item.name}
        title="Collections, notes and more"
        data-active={active}
        className={
          'organize relative z-1 shrink-0 inline-flex items-center justify-center text-(--soft) hover:text-(--accent) hover:bg-(--slate-4) data-[active=true]:text-(--accent) rounded-lg ' +
          (label ? 'px-3 h-9 gap-2 text-[13px] border border-solid border-(--line)' : 'size-8')
        }
      >
        <Icon size={16} aria-hidden="true" />
        {label && 'Organize'}
      </Dialog.Trigger>
      {open && <Editor item={item} close={() => setOpen(false)} />}
    </Dialog.Root>
  )
}
