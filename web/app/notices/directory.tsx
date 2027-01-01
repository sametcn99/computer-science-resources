'use client'
import { useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { groups, identifiers, type Notice, type License } from './model'
const overline = 'font-mono text-[11px] font-semibold uppercase tracking-[.17em]'

type Entry = Omit<Notice, 'files' | 'note' | 'url'>
const clean = (v: string) =>
  v
    .toLowerCase()
    .replace(/[/@_-]+/g, ' ')
    .trim()
export function Directory({
  rows,
  licenses
}: {
  rows: Entry[]
  licenses: Pick<License, 'id' | 'name'>[]
}) {
  const top = useRef<HTMLDivElement>(null)
  const [scope, choose] = useState('All components')
  const [q, find] = useState('')
  const [license, select] = useState('')
  const words = clean(q).split(/\s+/)
  const names = new Map(licenses.map((l) => [l.id, l.name]))
  const matches = rows.filter((r) => {
    const ids = identifiers(r.license)
    if (license && !ids.includes(license)) return false
    if (!q) return true
    const hay = clean(
      [r.name, r.version, r.group, r.license, ...ids.map((id) => names.get(id))].join(' ')
    )
    return words.every((w) => hay.includes(w))
  })
  const visible = matches.filter((r) => scope === 'All components' || r.group === scope)
  function reset() {
    find('')
    select('')
    choose('All components')
  }
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[225px_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Component groups" className="min-w-0 lg:sticky lg:top-28 self-start">
        <h2 className={overline + ' mb-3! text-(--soft)'}>Browse by use</h2>
        <div className="flex overflow-auto gap-1 pb-1 lg:flex-col">
          {['All components', ...groups].map((g) => (
            <button
              type="button"
              key={g}
              aria-pressed={scope === g}
              onClick={() => {
                choose(g)
                if (top.current && top.current.getBoundingClientRect().top < 100)
                  top.current.scrollIntoView({ block: 'start' })
              }}
              className="justify-start! shrink-0 rounded-lg px-3 min-h-11 gap-4 text-sm whitespace-nowrap text-(--slate-12) hover:bg-(--slate-3) aria-pressed:bg-(--mint-3) aria-pressed:text-(--mint-11)"
            >
              {g}
              <span className="ml-auto text-xs tabular-nums">
                {g === 'All components'
                  ? matches.length
                  : matches.filter((r) => r.group === g).length}
              </span>
            </button>
          ))}
        </div>
      </nav>
      <div ref={top} className="min-w-0 scroll-mt-32">
        <search className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,auto)]">
          <div className="flex items-center min-w-0 gap-3 px-3 py-1 rounded-xl border border-solid border-(--line) bg-(--slate-2) focus-within:border-(--mint-9)">
            <Search aria-hidden="true" className="shrink-0 text-(--mint-11)" />
            <input
              type="search"
              className="min-w-0 grow text-base min-h-10 px-0 bg-transparent! border-0! outline-none! [&::-webkit-search-cancel-button]:hidden"
              aria-label="Search notices"
              placeholder="Package, version or license"
              value={q}
              onChange={(e) => find(e.target.value)}
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                className="size-10 shrink-0"
                onClick={() => find('')}
              >
                <X />
              </button>
            )}
          </div>
          <select
            aria-label="Filter by license"
            value={license}
            onChange={(e) => select(e.target.value)}
            className="px-3 min-h-12 w-full text-sm rounded-xl border border-solid border-(--line) text-(--slate-12) bg-(--slate-2)"
          >
            <option value="">All licenses</option>
            {licenses.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id}
              </option>
            ))}
          </select>
        </search>
        <div className="flex gap-3 items-center justify-between min-h-14">
          <span role="status" className="text-(--soft) text-sm tabular-nums">
            {visible.length === 1 ? '1 component' : visible.length + ' components'}
          </span>
          {(q || license || scope !== 'All components') && (
            <button type="button" className="text-sm text-(--mint-11) min-h-11" onClick={reset}>
              Reset filters
            </button>
          )}
        </div>
        {!visible.length && (
          <p className="p-8 bg-(--slate-2) rounded-xl text-center text-(--soft)">
            No matching components. Try a different name or license.
          </p>
        )}
        {groups.map((group) => {
          const items = visible.filter((r) => r.group === group)
          if (!items.length) return null
          return (
            <section className="mb-7" key={group}>
              <h3 className="mb-2! text-lg font-semibold tracking-tight">{group}</h3>
              <div className="rounded-xl border border-solid border-(--line) bg-(--slate-2) divide-y divide-(--line) overflow-hidden [&_a]:grid! [&_a]:grid-cols-[minmax(0,1fr)_auto] sm:[&_a]:grid-cols-[minmax(0,1fr)_minmax(90px,auto)_20px] [&_a]:items-center [&_a]:gap-x-4 [&_a]:gap-y-2 [&_a]:p-4 [&_a:hover]:bg-(--slate-3) [&_b]:font-medium [&_b]:text-[15px] [&_b]:wrap-anywhere [&_small]:font-normal [&_small]:ml-2 [&_small]:text-(--soft) [&_small]:text-xs [&_code]:rounded-md [&_code]:bg-(--mint-3) [&_code]:text-(--mint-11) [&_code]:py-1 [&_code]:px-2 [&_code]:text-xs [&_code]:w-fit [&_code]:max-w-[240px] [&_code]:wrap-anywhere [&_code]:col-start-1 sm:[&_code]:col-start-2 sm:[&_code]:justify-self-end [&_i]:row-start-1 [&_i]:col-start-2 sm:[&_i]:col-start-3 [&_i]:text-(--soft) [&_i]:not-italic">
                {items.map((r) => (
                  <a href={'/notices/' + r.id} key={r.id}>
                    <b>
                      {r.name}
                      {r.version && <small>{r.version}</small>}
                    </b>
                    <code>{r.license}</code>
                    <i aria-hidden="true">→</i>
                  </a>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
