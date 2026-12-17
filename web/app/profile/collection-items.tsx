import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ListChecks,
  BookmarkPlus,
  Check,
  Filter,
  Plus,
  Search,
  X,
  BookOpen,
  Library,
  FolderOpen
} from 'lucide-react'
import { normalize } from '../../../shared/search'
import type { Material } from './model'
import { groups } from '../../../shared/resource-facets'
import { Organize } from './organize'
import { transferItems, reorder } from './collection-actions'
import { change, useProfile } from './state'
import { toggle, type Reference } from './local'
import { usePreferences } from '../store'
import { Mark } from '../mark'
import { notify } from '../notice'

const filters: Record<string, string[]> = {
  ...groups,
  Price: ['free', 'freemium', 'paid']
}
const smallBtn =
  'inline-flex items-center justify-center gap-[7px] rounded-[9px] border border-solid border-(--slate-6) text-[13px] font-medium px-[12px] min-h-[38px] hover:bg-(--slate-4) aria-pressed:bg-(--mint-3) aria-pressed:text-(--accent) [&_svg]:size-[15px]'

export function CollectionItems({
  urls,
  name,
  requestCatalog,
  rows,
  entries,
  failed,
  update
}: {
  urls: string[]
  rows?: Material[]
  name: string
  requestCatalog: () => void
  entries: Map<string, Reference>
  failed: boolean
  update: (urls: string[]) => boolean
}) {
  const [browse, setBrowse] = useState(false)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [limit, setLimit] = useState(20)
  const saved = usePreferences((s) => s.saved)
  const members = new Set(urls)
  const prefs = useProfile((s) => s.prefs)
  const [managing, manage] = useState(false)
  const [picked, pick] = useState<string[]>([])
  const [target, destination] = useState('')
  const targets = prefs.collections.filter((c) => c.name !== name)
  useEffect(() => {
    if (browse) requestCatalog()
  }, [browse, requestCatalog])
  function transfer(move: boolean) {
    if (!target || !picked.length) return
    const next = transferItems(prefs, name, target, picked, move)
    if (next !== prefs && change(next)) {
      notify((move ? 'Moved to ' : 'Copied to ') + target, 'success')
      pick([])
      manage(false)
    }
  }
  const additions = saved.filter((url) => !members.has(url))
  const active = Object.values(chosen).filter(Boolean)
  const terms = normalize(query).split(' ').filter(Boolean)
  const candidates = useMemo(
    () => (browse ? (rows?.map((r) => r.url) ?? []) : urls),
    [browse, rows, urls]
  )
  const options = useMemo(() => {
    if (!expanded) return []
    const seen = new Set<string>()
    for (const url of candidates) {
      const row = entries.get(url)
      if (row?.price) seen.add(row.price)
      for (const tag of row?.labels ?? []) seen.add(tag)
    }
    return Object.entries(filters)
      .map(([k, list]) => [k, list.filter((v) => chosen[k] === v || seen.has(v))] as const)
      .filter(([, list]) => list.length)
  }, [candidates, entries, expanded, chosen])
  const searching = terms.length > 0
  const index = useMemo(() => {
    if (!searching) return
    return new Map(
      candidates.map((url) => {
        const r = entries.get(url)
        return [
          url,
          normalize(
            [r?.name, r?.topic, url, ...(r?.labels ?? []), prefs.notes[url]?.body].join(' ')
          )
        ]
      })
    )
  }, [searching, candidates, entries, prefs.notes])
  const matches = candidates.filter((url) => {
    const r = entries.get(url)
    return (
      active.every((v) => r?.price === v || r?.labels?.includes(v)) &&
      terms.every((t) => index?.get(url)?.includes(t))
    )
  })
  function reset() {
    setQuery('')
    setChosen({})
    setLimit(20)
  }
  function switchView(value: boolean) {
    reset()
    setExpanded(false)
    setBrowse(value)
    pick([])
    manage(false)
  }
  const filtering = !!(active.length || terms.length)
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-[10px] mb-[16px]">
        <div className="inline-flex gap-[3px] rounded-[11px] p-[4px] bg-(--slate-1) border border-solid border-(--line) @max-[540px]:w-full">
          {['In collection', 'Add resources'].map((label, i) => {
            const Icon = i ? Library : FolderOpen
            return (
              <button
                type="button"
                key={label}
                aria-pressed={browse === !!i}
                onClick={() => switchView(!!i)}
                className="flex-1 whitespace-nowrap min-h-[34px] text-[13px] @max-[410px]:text-[12px] font-medium inline-flex justify-center items-center gap-[7px] rounded-[7px] px-[12px] @max-[430px]:px-[5px] text-(--soft) hover:text-(--slate-12) aria-pressed:text-(--slate-12) aria-pressed:bg-(--slate-4) aria-pressed:shadow-sm"
              >
                <Icon aria-hidden="true" className="size-[15px] @max-[410px]:hidden" />
                {label}
              </button>
            )
          })}
        </div>
        {!browse && !!urls.length && (
          <button
            type="button"
            className={smallBtn}
            aria-pressed={managing}
            onClick={() => {
              manage(!managing)
              pick([])
              reset()
            }}
          >
            <ListChecks />
            Organize items
          </button>
        )}
        {(browse || !urls.length) && additions.length > 0 && (
          <button
            className={smallBtn}
            type="button"
            aria-label="Add bookmarked resources"
            onClick={() => {
              if (update([...urls, ...additions]))
                notify(
                  'Added ' +
                    additions.length +
                    (additions.length === 1 ? ' favorite' : ' favorites'),
                  'success'
                )
            }}
          >
            <BookmarkPlus aria-hidden="true" />
            Add favorites ({additions.length})
          </button>
        )}
      </div>
      {!browse && !rows && urls.some((url) => !entries.has(url)) && (
        <div className="flex flex-wrap gap-2 items-center mb-3 text-[13px] text-(--soft)">
          {failed ? (
            'Catalog unavailable. Reload to retry.'
          ) : (
            <>
              <span>Some older items only have a saved address.</span>
              <button type="button" className={smallBtn} onClick={requestCatalog}>
                Load catalog details
              </button>
            </>
          )}
        </div>
      )}
      {managing && !!urls.length && (
        <div className="flex items-center flex-wrap gap-2 rounded-xl bg-(--slate-3) p-3 mb-3 text-xs">
          <button
            type="button"
            className={smallBtn}
            onClick={() => pick(picked.length === matches.length ? [] : matches)}
          >
            {picked.length === matches.length ? 'Deselect all' : 'Select results'}
          </button>
          {targets.length ? (
            <>
              <select
                className="flex-1 min-w-0 max-w-full"
                aria-label="Destination collection"
                value={target}
                onChange={(e) => destination(e.target.value)}
              >
                <option value="">Choose collection</option>
                {targets.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!target || !picked.length}
                className={smallBtn + ' disabled:opacity-40'}
                onClick={() => transfer(false)}
              >
                Copy ({picked.length})
              </button>
              <button
                type="button"
                disabled={!target || !picked.length}
                className={smallBtn + ' disabled:opacity-40'}
                onClick={() => transfer(true)}
              >
                Move ({picked.length})
              </button>
            </>
          ) : (
            <span>Create another collection to move or copy items.</span>
          )}
          <p className="basis-full text-(--soft)">
            Use the arrows to reorder items. Clear filters to change the order.
          </p>
        </div>
      )}
      {!browse && !urls.length ? (
        <div className="py-[30px] text-center">
          <BookOpen aria-hidden="true" className="mx-auto mb-[12px] size-[28px] text-(--accent)" />
          <p className="font-semibold">No resources yet</p>
          <button
            type="button"
            className="text-(--accent) text-[13px] min-h-[40px] hover:underline"
            onClick={() => switchView(true)}
          >
            Browse the catalog
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-[9px]">
            <div className="min-w-0 flex-1 relative">
              <Search
                aria-hidden="true"
                className="absolute left-[13px] top-[13px] size-[16px] text-(--soft)"
              />
              <input
                type="search"
                className="w-full pl-[38px]!"
                aria-label="Technology or resource"
                placeholder={browse ? 'Search the catalog' : 'Search this collection'}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLimit(20)
                }}
              />
            </div>
            <button
              className={smallBtn}
              type="button"
              aria-label="Filters"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <Filter aria-hidden="true" />
              <span className="@max-[430px]:hidden">Filters</span>
              {active.length || null}
            </button>
          </div>
          {expanded && (
            <div className="grid gap-[10px] grid-cols-[repeat(auto-fit,minmax(min(100%,130px),1fr))] mt-[12px]">
              {options.map(([k, list]) => (
                <select
                  key={k}
                  aria-label={k}
                  className="min-w-0 w-full"
                  value={chosen[k] ?? ''}
                  onChange={(e) => {
                    setChosen({ ...chosen, [k]: e.target.value })
                    setLimit(20)
                  }}
                >
                  <option value="">{k}</option>
                  {list.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ))}
            </div>
          )}
          {browse || filtering ? (
            <div className="flex items-center justify-between gap-[10px] min-h-[45px] text-[12px] text-(--soft)">
              <span role="status">
                {browse && failed
                  ? 'Catalog unavailable. Reload to retry.'
                  : browse && !rows
                    ? 'Loading catalog…'
                    : matches.length.toLocaleString('en-US') +
                      (matches.length === 1 ? ' resource' : ' resources')}
              </span>
              {filtering && (
                <button
                  type="button"
                  className="text-(--accent) hover:underline py-[8px]"
                  onClick={reset}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="h-[16px]" />
          )}
          {(!browse || rows) && !matches.length && (
            <p className="text-center py-[24px] text-(--soft)">No resources match your search.</p>
          )}
          <ul>
            {matches.slice(0, limit).map((url) => {
              const r = entries.get(url)
              const name = r?.name ?? url
              const included = members.has(url)
              const action =
                (included ? 'Remove ' : 'Add ') +
                name +
                (included ? ' from collection' : ' to collection')
              const Icon = included ? (browse ? Check : X) : Plus
              return (
                <li
                  key={url}
                  className="flex gap-[12px] @max-[420px]:gap-1 items-center [border-top:1px_solid_var(--line)] py-[13px]"
                >
                  {managing && (
                    <input
                      type="checkbox"
                      className="size-4 accent-(--accent)"
                      aria-label={'Select ' + name}
                      checked={picked.includes(url)}
                      onChange={() => pick(toggle(picked, url))}
                    />
                  )}
                  <a
                    referrerPolicy="no-referrer"
                    href={r?.slug ? '/resource/' + r.slug : url}
                    className="flex items-center min-w-0 gap-[13px] flex-1 hover:text-(--accent)"
                  >
                    <span className="shrink-0 grid @max-[420px]:hidden place-items-center size-[40px] bg-(--slate-3) rounded-[11px] [&>*]:size-[24px] [&>*]:text-[14px]">
                      {r?.kind === 'resource' ? <Mark local row={r} /> : <BookOpen size={16} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-[14px] leading-[1.4]">{name}</span>
                      <span className="block text-[12px] text-(--soft) mt-[3px]">
                        {r?.kind === 'post' ? 'Post · ' : ''}
                        {r?.topic ?? 'Original link'}
                      </span>
                    </span>
                  </a>
                  {!browse && !managing && <Organize item={r ?? { kind: 'link', url, name }} />}
                  {managing && !filtering && (
                    <div className="flex flex-wrap gap-1">
                      {([-1, 1] as const).map((delta) => {
                        const Icon = delta === 1 ? ArrowDown : ArrowUp
                        return (
                          <button
                            type="button"
                            key={delta}
                            className="size-8 rounded-lg hover:bg-(--slate-4) disabled:opacity-25"
                            aria-label={'Move ' + name + (delta === 1 ? ' down' : ' up')}
                            disabled={urls[delta === 1 ? urls.length - 1 : 0] === url}
                            onClick={() => update(reorder(urls, url, delta))}
                          >
                            <Icon size={15} />
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {r?.price && !managing && (
                    <span className="text-[12px] capitalize text-(--soft) @max-[550px]:hidden">
                      {r.price}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={action}
                    title={action}
                    aria-pressed={browse ? included : undefined}
                    onClick={() => update(toggle(urls, url))}
                    className="inline-grid place-items-center rounded-[10px] size-[36px] shrink-0 border border-solid border-(--line) text-(--soft) hover:bg-(--slate-4) hover:text-(--accent) aria-pressed:bg-(--mint-3) aria-pressed:text-(--accent) aria-pressed:border-(--mint-6)"
                  >
                    <Icon aria-hidden="true" size={17} />
                  </button>
                </li>
              )
            })}
          </ul>
          {matches.length > limit && (
            <button
              type="button"
              className={smallBtn + ' w-full mt-[12px]'}
              onClick={() => setLimit(limit + 20)}
            >
              More resources
            </button>
          )}
        </>
      )}
    </>
  )
}
