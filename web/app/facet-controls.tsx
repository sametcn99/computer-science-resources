'use client'
import { SlidersHorizontal, X } from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { groups, resourceQuery } from '../../shared/resource-facets'
import { aliases, normalize } from '../../shared/search'

export const MatchContext = createContext('')
export function Highlight({ text }: { text: string }) {
  const query = useContext(MatchContext)
  if (!query) return text
  const terms = new Set(normalize(resourceQuery(query).text).split(' ').filter(Boolean))
  for (const word of [...terms]) {
    const alias = aliases.get(word)
    if (alias) terms.add(alias)
  }
  let offset = 0
  return text.split(/([\p{L}\p{N}+#]+)/u).map((part, i) => {
    offset += part.length
    if (!(i % 2) || !terms.has(normalize(part))) return part
    return (
      <mark key={offset} className="bg-(--mint-4) text-(--mint-12) rounded-[3px]">
        {part}
      </mark>
    )
  })
}

export function FacetControls({
  base,
  tags,
  change,
  price,
  resetPrice
}: {
  base: string
  tags: string[]
  change: (list: string[]) => void
  price: string
  resetPrice?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [available, setAvailable] = useState<{ base: string; tags: Set<string> }>()
  useEffect(() => {
    if (!open || available?.base === base) return
    const c = new AbortController()
    const params = new URLSearchParams({ collection: base, mode: 'facets' })
    fetch('/collection-search.json?' + params, { signal: c.signal })
      .then(async (response) => {
        if (!response.ok) return
        const values: string[] = await response.json()
        if (!c.signal.aborted) setAvailable({ base, tags: new Set(values) })
      })
      .catch(() => {})
    return () => c.abort()
  }, [base, open, available])
  const list = Object.entries(groups)
    .map(
      ([key, options]) =>
        [
          key,
          options.filter(
            (tag) => tags.includes(tag) || available?.base !== base || available.tags.has(tag)
          )
        ] as const
    )
    .filter(([, options]) => options.length)
  const chip =
    'inline-flex gap-1 items-center px-2.5 min-h-8 rounded-lg text-xs font-medium border border-solid border-(--mint-6) text-(--mint-11) bg-(--mint-2) hover:bg-(--mint-4)'
  return (
    <div className="mb-4 -mt-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="inline-flex gap-2 text-[13px] rounded-lg border border-solid border-(--slate-6) bg-(--slate-2) hover:bg-(--slate-4) items-center px-3 min-h-9 aria-expanded:text-(--accent)"
          aria-expanded={open}
          aria-controls="resource-filters"
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal size={15} />
          More filters
        </button>
        {price !== 'all' && resetPrice && (
          <button
            type="button"
            className={chip}
            onClick={resetPrice}
            aria-label={'Remove ' + price + ' filter'}
          >
            {price}
            <X size={13} />
          </button>
        )}
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            className={chip}
            aria-label={'Remove ' + tag + ' filter'}
            onClick={() => change(tags.filter((t) => tag !== t))}
          >
            {tag}
            <X size={13} />
          </button>
        ))}
        {!!tags.length && (
          <button
            type="button"
            onClick={() => change([])}
            className="min-h-8 text-xs text-(--soft) hover:text-(--accent)"
          >
            Clear extra filters
          </button>
        )}
      </div>
      <div
        hidden={!open}
        id="resource-filters"
        className="mt-3 p-4 rounded-xl bg-(--slate-2) border border-solid border-(--line)"
      >
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,152px),1fr))]">
          {list.map(([group, options]) => (
            <label key={group} className="grid gap-1.5 text-xs font-medium text-(--soft)">
              {group}
              <select
                className="w-full min-w-0 text-[13px] text-(--slate-12) bg-(--slate-3) border border-solid border-(--slate-6) rounded-lg px-2 h-10"
                value={tags.find((t) => options.includes(t)) ?? ''}
                onChange={(e) =>
                  change(
                    [...tags.filter((t) => !options.includes(t)), e.target.value].filter(Boolean)
                  )
                }
              >
                <option value="">Any</option>
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="text-xs text-(--soft) mt-3">
          Filters use catalog notes and text matches. A specific choice excludes resources with
          missing information.
        </p>
      </div>
    </div>
  )
}
