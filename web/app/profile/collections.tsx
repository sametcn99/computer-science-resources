import { feature } from '../metrics/client'
import { useState } from 'react'
import { download, type Reference } from './local'
import { markdown, sharedSelection, sharedEntries } from './collection-actions'
import { Download, Check, Folder, FolderOpen, Link2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { copyText, notify } from '../notice'
import type { Settings } from './local'
import type { Material } from './model'
import { change } from './state'
import { CollectionArt } from './collection-art'
import { CollectionItems } from './collection-items'

const tones = [
  'text-(--accent)',
  'text-[#b9a6ff]',
  'text-[#ffb988]',
  'text-[#91c4ff]',
  'text-[#f4aaca]'
]
const panel = 'min-w-0 rounded-[16px] border border-solid border-(--line) bg-(--slate-2)'
const primary =
  'min-h-[42px] rounded-[10px] font-semibold inline-flex items-center justify-center gap-[7px] px-[16px] bg-(--accent) text-(--mint-1) hover:bg-(--mint-10) text-[13px] disabled:cursor-default disabled:opacity-60'
const tool =
  'inline-grid place-items-center rounded-[9px] size-[36px] text-(--soft) hover:bg-(--slate-4) hover:text-(--accent) disabled:opacity-40 disabled:cursor-default [&_svg]:size-[16px]'

function NameForm({
  original = '',
  names,
  save,
  cancel,
  shared = false
}: {
  original?: string
  names: string[]
  save: (title: string) => void
  cancel?: () => void
  shared?: boolean
}) {
  const [name, setName] = useState(original)
  const title = name.trim()
  const duplicate = title !== original && names.includes(title)
  return (
    <form
      className="min-w-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (title && !duplicate) save(title)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancel?.()
      }}
    >
      <div className="flex gap-[9px] @max-[560px]:flex-col">
        <input
          aria-label="Collection name"
          className="min-w-0 flex-1"
          placeholder="Collection name, e.g. System design"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={duplicate}
        />
        <div className="flex items-center gap-[6px]">
          <button type="submit" className={primary + ' flex-1'} disabled={!title || duplicate}>
            {original ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            {original ? 'Save name' : shared ? 'Save shared collection' : 'Create collection'}
          </button>
          {cancel && (
            <button type="button" className={tool} aria-label="Cancel" onClick={cancel}>
              <X />
            </button>
          )}
        </div>
      </div>
      {duplicate && (
        <p role="alert" className="text-[13px] mt-[8px] text-[#ffabab]">
          This name is already in use.
        </p>
      )}
    </form>
  )
}

export default function Collections({
  prefs,
  shared,
  rows,
  failed,
  browse,
  entries
}: {
  prefs: Settings
  shared: [string, string][]
  rows?: Material[]
  failed: boolean
  browse: () => void
  entries: Map<string, Reference>
}) {
  const [selected, select] = useState('')
  const [editor, edit] = useState<'new' | 'rename' | 'delete' | 'share' | null>(null)
  const { collections } = prefs
  const names = collections.map((c) => c.name)
  const index = Math.max(0, names.indexOf(selected))
  const current = collections[index]
  const tone = tones[index % tones.length]
  function choose(name: string) {
    select(name)
    edit(null)
  }
  function stored(urls: string[]) {
    const items = { ...prefs.items }
    for (const url of urls) {
      const r = entries.get(url)
      if (r) items[url] = r
    }
    return items
  }
  function save(name: string, urls: string[] = [], imported: Reference[] = []) {
    const items = stored(urls)
    for (const ref of imported) items[ref.url] ??= ref
    if (change({ ...prefs, items, collections: [...collections, { name, urls }] })) {
      feature('collection_created')
      choose(name)
      if (shared.length) location.hash = 'collections'
    }
  }
  function update(urls: string[], name = current.name) {
    return change({
      ...prefs,
      items: stored(urls),
      collections: collections.map((c, i) => (i === index ? { name, urls } : c))
    })
  }
  const personal = new Set(prefs.custom.map((item) => item.url))
  const preview =
    editor === 'share' && current ? sharedSelection(current.urls, entries, personal) : undefined
  function share() {
    const { fragment, size, posts, skipped } =
      preview ?? sharedSelection(current.urls, entries, personal)
    if (!size) {
      notify(
        'No public entries available. Load the catalog for older items or use Markdown.',
        'warning'
      )
      return
    }
    if (fragment.length > 7000) {
      notify('This collection is too large for a link. Split it or download Markdown.', 'warning')
      return
    }
    if (!preview && (posts || skipped)) {
      edit('share')
      return
    }
    void copyText(location.origin + '/profile#' + fragment, 'Collection link copied')
    edit(null)
  }

  if (shared.length) {
    const waiting = shared.some(([key]) => key === 'item') && !rows && !failed
    const items = waiting ? [] : sharedEntries(shared, rows)
    return (
      <section className={panel + ' p-[22px]'}>
        <h2>
          <Link2 className="text-(--accent)" size={19} />
          Shared collection
        </h2>
        {items.length ? (
          <>
            {items.some((r) => r.kind === 'post') && (
              <p className="hint">
                Post links came from the sender. Check the displayed domains before opening them.
              </p>
            )}
            {shared.length > items.length && (
              <p role="status" className="hint">
                {shared.length - items.length} unavailable, duplicate or invalid items skipped.
              </p>
            )}
            <ul className="my-[18px]">
              {items.map((r) => (
                <li className="[border-top:1px_solid_var(--line)] py-[12px]" key={r.url}>
                  {r.kind === 'post' ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-(--accent) wrap-anywhere"
                    >
                      {r.name} · {new URL(r.url).hostname} ↗
                    </a>
                  ) : (
                    <a className="hover:text-(--accent)" href={'/resource/' + r.slug}>
                      {r.name}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <NameForm
              shared
              names={names}
              save={(name) =>
                save(
                  name,
                  items.map((r) => r.url),
                  items
                )
              }
            />
          </>
        ) : (
          <p className="mt-[14px] text-(--soft)" role="status">
            {failed
              ? 'Catalog unavailable. Reload to retry.'
              : waiting
                ? 'Loading catalog…'
                : 'No matching resources or valid posts remain.'}
          </p>
        )}
      </section>
    )
  }
  return !current ? (
    <section
      className={
        panel +
        ' flex items-center justify-between gap-[24px] p-[clamp(20px,4cqw,42px)] bg-[radial-gradient(ellipse_at_top_right,#23433f45,transparent_62%)]'
      }
    >
      <div className="min-w-0 flex-1 max-w-[560px]">
        <h2 className="text-[clamp(21px,3cqw,27px)]! tracking-tight">
          Create your first collection
        </h2>
        <p className="text-(--soft) mt-[7px] mb-[22px]">
          Keep resources for a project, course, or topic together.
        </p>
        <NameForm names={names} save={save} />
      </div>
      <CollectionArt />
    </section>
  ) : (
    <div className="grid grid-cols-[clamp(210px,24%,265px)_minmax(0,1fr)] gap-[16px] items-start @max-[770px]:grid-cols-[minmax(0,1fr)]">
      <div className={panel + ' p-[12px] @max-[770px]:flex @max-[770px]:gap-[10px]'}>
        <div className="@max-[770px]:hidden">
          <h2 className="p-[6px_10px_14px]">My collections</h2>
          <div className="grid gap-[4px] max-h-[440px] overflow-y-auto p-[3px]">
            {collections.map((c, i) => {
              const Icon = i === index ? FolderOpen : Folder
              return (
                <button
                  type="button"
                  key={c.name}
                  aria-pressed={i === index}
                  onClick={() => choose(c.name)}
                  className="flex items-center gap-[10px] text-left rounded-[10px] px-[10px] py-[12px] text-[13px] font-medium hover:bg-(--slate-3) aria-pressed:bg-(--slate-4)"
                >
                  <Icon
                    className={'size-[18px] shrink-0 fill-current/15 ' + tones[i % tones.length]}
                    aria-hidden="true"
                  />
                  {c.name}
                  <span className="ml-auto text-[12px] font-normal tabular-nums text-(--soft)">
                    {c.urls.length}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <select
          aria-label="Active collection"
          value={current.name}
          onChange={(e) => choose(e.target.value)}
          className="hidden @max-[770px]:block min-w-0 flex-1"
        >
          {collections.map((c) => (
            <option value={c.name} key={c.name}>
              {c.name} ({c.urls.length})
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="New collection"
          className="flex items-center justify-center gap-[7px] border border-dashed border-(--slate-7) text-(--accent) rounded-[10px] min-h-[40px] text-[13px] font-medium w-full mt-[12px] hover:bg-(--mint-3) @max-[770px]:w-auto @max-[770px]:px-[12px] @max-[770px]:mt-0"
          onClick={() => edit('new')}
        >
          <Plus size={16} />
          <span className="@max-[510px]:hidden">New collection</span>
        </button>
      </div>
      <div className="grid gap-[14px] min-w-0 grid-cols-[minmax(0,1fr)]">
        {editor === 'new' && (
          <section className={panel + ' p-[20px]'}>
            <h2 className="mb-[12px]!">New collection</h2>
            <NameForm names={names} save={save} cancel={() => edit(null)} />
          </section>
        )}
        <section className={panel + ' p-[22px] @max-[540px]:p-[14px]'}>
          <div className="flex flex-wrap items-center justify-between gap-[10px] pb-[18px]">
            <div className="flex items-center min-w-0 gap-[14px]">
              <span
                className={
                  'grid place-items-center size-[46px] shrink-0 rounded-[13px] bg-current/10 ' +
                  tone
                }
              >
                <FolderOpen className="size-[23px] fill-current/15" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[21px]!">{current.name}</h2>
                <p className="text-[13px] text-(--soft) mt-[2px]" aria-live="polite">
                  {current.urls.length} {current.urls.length === 1 ? 'resource' : 'resources'}
                </p>
              </div>
            </div>
            <div className="flex items-center ml-auto @max-[540px]:w-full @max-[540px]:gap-[5px] @max-[540px]:[&_button]:flex-1 @max-[540px]:[&_button]:inline-flex @max-[540px]:[&_button]:justify-center @max-[540px]:[&_button]:gap-[5px] @max-[540px]:[&_button]:bg-(--slate-3)">
              <button
                type="button"
                className={tool}
                title="Rename collection"
                aria-label="Rename collection"
                onClick={() => edit('rename')}
              >
                <Pencil />
                <span className="hidden @max-[540px]:inline text-[12px]">Rename</span>
              </button>
              <button
                type="button"
                className={tool}
                title="Share collection"
                aria-label="Share collection"
                disabled={!current.urls.length}
                onClick={share}
              >
                <Link2 />
                <span className="hidden @max-[540px]:inline text-[12px]">Share</span>
              </button>
              <button
                type="button"
                className={tool}
                disabled={!current.urls.length}
                title="Download Markdown without personal notes"
                aria-label="Download collection Markdown"
                onClick={() => download(markdown(current, entries), 'csbuddy-collection.md')}
              >
                <Download />
                <span className="hidden @max-[540px]:inline text-[12px]">Export</span>
              </button>
              <button
                type="button"
                className={tool + ' hover:text-[#ffa6a6]!'}
                title="Delete collection"
                aria-label="Delete collection"
                onClick={() => edit('delete')}
              >
                <Trash2 />
                <span className="hidden @max-[540px]:inline text-[12px]">Delete</span>
              </button>
            </div>
          </div>
          {preview && (
            <div className="mb-4 p-4 bg-(--slate-3) rounded-xl text-sm">
              <p>
                Anyone with the link can see {preview.size} entries, including {preview.posts} post
                titles and URLs. Notes stay private.
              </p>
              {!!preview.skipped && (
                <p className="mt-2">{preview.skipped} personal or unavailable links excluded.</p>
              )}
              <div className="flex flex-wrap gap-3 mt-3">
                <button type="button" className={primary} onClick={share}>
                  Copy collection link
                </button>
                <button type="button" onClick={() => edit(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {editor === 'rename' && (
            <div className="mb-[16px]">
              <NameForm
                names={names}
                original={current.name}
                save={(name) => {
                  if (update(current.urls, name)) choose(name)
                }}
                cancel={() => edit(null)}
              />
            </div>
          )}
          {editor === 'delete' && (
            <div role="alert" className="mb-[16px] p-[16px] bg-(--slate-3) rounded-[12px]">
              <p>Delete “{current.name}”? Your favorites will stay saved.</p>
              <div className="flex items-center gap-[16px] mt-[12px]">
                <button
                  type="button"
                  className="text-[13px] text-[#ffabab] font-semibold"
                  onClick={() => {
                    if (
                      change({
                        ...prefs,
                        collections: collections.filter((_, i) => index !== i)
                      })
                    )
                      choose('')
                  }}
                >
                  Confirm deletion
                </button>
                <button type="button" onClick={() => edit(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          <CollectionItems
            key={current.name}
            rows={rows}
            failed={failed}
            entries={entries}
            requestCatalog={browse}
            name={current.name}
            urls={current.urls}
            update={update}
          />
        </section>
      </div>
    </div>
  )
}
