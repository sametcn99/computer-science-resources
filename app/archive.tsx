'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as Select from '@radix-ui/react-select'
import * as Toggle from '@radix-ui/react-toggle-group'
import {
  ArrowDownWideNarrow,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  ArrowRight
} from 'lucide-react'
import type { Collection } from './catalog'
import { pagePath, pageSize, prices, type NavigationSection } from './shared'
import { usePreferences } from './store'
import { Shell, Card, label } from './library'
import { SearchBox } from './search-box'
import { createSearchIndex, searchRows, suggestName, maxQuery } from './search'
import Carousel from './carousel'
import { VirtualResults, rememberPosition } from './virtual-results'
const sorts = ['Default', 'Name A–Z', 'Name Z–A']
type Props = { collection: Collection; page: number; sections: NavigationSection[]; total: number }

function SortMenu({ sort, onChange }: { sort: string; onChange: (value: string) => void }) {
  return (
    <Select.Root value={sort} onValueChange={onChange}>
      <Select.Trigger className="sort" aria-label={'Sort by ' + sort}>
        <ArrowDownWideNarrow />
        <Select.Value>{sort}</Select.Value>
        <Select.Icon>
          <ChevronDown />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={6} className="menu">
          <Select.Viewport>
            {sorts.map((value) => (
              <Select.Item key={value} value={value}>
                <Select.ItemText>{value}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}

function Pagination({
  base,
  page,
  count,
  local,
  onChange
}: {
  base: string
  page: number
  count: number
  local: boolean
  onChange: (n: number) => void
}) {
  if (count < 2) return null
  function item(n: number, title: string, content: React.ReactNode) {
    const props = {
      'aria-label': title,
      'aria-current': n === page ? ('page' as const) : undefined
    }
    return local ? (
      <button key={title} {...props} onClick={() => onChange(n)}>
        {content}
      </button>
    ) : (
      <a key={title} {...props} href={pagePath(base, n)}>
        {content}
      </a>
    )
  }
  const items = []
  for (let i = 1; i <= count; i++) {
    if (i === 1 || i === count || Math.abs(i - page) <= 1) items.push(item(i, 'Page ' + i, i))
    else if (i === 2 || i === count - 1) items.push(<span key={i}>…</span>)
  }
  return (
    <nav className="pagination" aria-label="Pages">
      {page > 1 && item(page - 1, 'Previous page', <ChevronLeft />)}
      {items}
      {page < count && item(page + 1, 'Next page', <ChevronRight />)}
    </nav>
  )
}

export default function Archive({ collection: c, sections, page, total }: Props) {
  const { view, setView, saved, infinite, setInfinite } = usePreferences()
  const defaults = { query: '', price: c.price ?? 'all', sort: sorts[0], current: page }
  const [state, setState] = useState(defaults)
  const { query, price, sort, current } = state
  const main = useRef<HTMLHeadingElement>(null)
  const editing = useRef(false)
  const focusVirtual = useRef<() => void>(null)
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search)
      const filter = params.get('price')
      const query = (params.get('q') ?? '').slice(0, maxQuery)
      const price = !c.topic && prices.some((p) => p === filter) ? filter! : (c.price ?? 'all')
      const sort = sorts[Number(params.get('sort'))] ?? sorts[0]
      const n = Number(params.get('page'))
      const filtered = query.trim() || sort !== sorts[0] || price !== (c.price ?? 'all') || c.saved
      const current = filtered
        ? Number.isSafeInteger(n) && n > 0
          ? n
          : 1
        : location.pathname === c.base
          ? 1
          : page
      setState({ query, price, sort, current })
      editing.current = false
    }
    restore()
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [c, page])
  const term = query.trim()
  const local = !!(c.saved || term || price !== (c.price ?? 'all') || sort !== sorts[0])
  const topicBase = '/resources/' + c.category + '/' + c.topic
  const topicParams = new URLSearchParams()
  if (term) topicParams.set('q', term)
  if (sort !== sorts[0]) topicParams.set('sort', String(sorts.indexOf(sort)))
  const index = useMemo(() => createSearchIndex(c.rows, sections), [c.rows, sections])
  const scoped = useMemo(
    () =>
      index.filter(
        ({ row }) =>
          (!c.saved || saved.includes(row.url)) && (price === 'all' || price === row.price)
      ),
    [index, c.saved, price, saved]
  )
  function matchingRows(value: string) {
    const matches = searchRows(scoped, value)
    if (sort !== sorts[0])
      matches.sort((a, b) => a.name.localeCompare(b.name, 'en') * (sort === sorts[1] ? 1 : -1))
    return matches
  }
  const rows = matchingRows(term)
  const suggestion = term && !rows.length ? suggestName(scoped, term) : undefined
  const count = Math.ceil(rows.length / pageSize)
  const active = Math.min(current, count || 1)
  const offset = (active - 1) * pageSize
  const results = rows.slice(offset, active * pageSize)
  const continuous = infinite && count > 1
  const globalSearch = '/?q=' + encodeURIComponent(term)
  function update(patch: Partial<typeof state>, typing = false) {
    const next = { ...state, current: 1, ...patch }
    setState(next)
    const url = new URL(location.href)
    url.pathname = c.base
    url.hash = ''
    const params = url.searchParams
    for (const [key, value] of Object.entries({
      q: next.query.trim(),
      price: c.topic || next.price === 'all' ? '' : next.price,
      sort: next.sort === sorts[0] ? '' : String(sorts.indexOf(next.sort)),
      page: next.current > 1 ? String(next.current) : ''
    })) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    // One history entry per search, not per keystroke.
    if (url.href !== location.href) {
      if (typing && editing.current && next.query.trim()) history.replaceState(null, '', url)
      else {
        if (continuous) rememberPosition()
        history.pushState(null, '', url)
      }
    }
    editing.current = typing && !!next.query.trim()
    if (window.scrollY > 0) window.scrollTo(0, 0)
  }
  function focusResults() {
    editing.current = false
    if (focusVirtual.current) return focusVirtual.current()
    const first = document.querySelector<HTMLAnchorElement>('.results .resource a')
    const target = first ?? main.current
    target?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    target?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <Shell
      collection={c}
      sections={sections}
      total={total}
      searchForm={
        <SearchBox
          sections={sections}
          archive={{
            title: c.title,
            base: c.base,
            saved: c.saved,
            value: query,
            onChange: (value) => update({ query: value }, true),
            onSubmit: focusResults,
            onBlur: () => {
              editing.current = false
            },
            matches: matchingRows
          }}
        />
      }
    >
      {' '}
      {c.category && !term && (
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href="/">All resources</a>
          <ChevronRight />
          {c.topic && (
            <>
              <a href={'/resources/' + c.category}>
                {sections.find((s) => s.id === c.category)?.name}
              </a>
              <ChevronRight />
            </>
          )}
          <span>{c.title}</span>
        </nav>
      )}
      <div className="heading">
        <h1 ref={main} tabIndex={-1}>
          {term ? (
            'Search results'
          ) : (
            <>
              {c.price && label(c.price) + ' '}
              {c.base === '/' ? (
                <>
                  All <span className="sr">computer science </span>resources
                </>
              ) : (
                c.title
              )}
              {active > 1 && <span className="sr"> – Page {active}</span>}
            </>
          )}
        </h1>
        <span className="count" role="status">
          {rows.length}
          <span className="sr"> results</span>
        </span>
      </div>
      {!term && c.category && !c.price && active === 1 && (
        <p className="collection-intro">{c.description}</p>
      )}
      {term && (
        <div className="search-context">
          <span>
            {c.base === '/' ? 'All resources' : c.title} · <strong>“{term}”</strong>
          </span>
          {(c.category || c.saved) && (
            <a href={globalSearch}>
              Search all resources <ArrowRight />
            </a>
          )}
        </div>
      )}
      {!term && c.topics && !c.topic && (
        <nav className="topics" aria-label="Topics">
          {c.topics.map((t) => (
            <a key={t.id} href={'/resources/' + c.category + '/' + t.id}>
              {t.name}
            </a>
          ))}
        </nav>
      )}
      {c.picks?.length && !local && active === 1 ? <Carousel picks={c.picks} /> : null}
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Pricing">
          {['all', ...prices].map((p) =>
            c.topic ? (
              <a
                key={p}
                href={
                  topicBase +
                  (p === 'all' ? '' : '/' + p) +
                  (topicParams.size ? '?' + topicParams.toString() : '')
                }
                aria-current={price === p ? 'page' : undefined}
              >
                {label(p)}
              </a>
            ) : (
              <button
                key={p}
                aria-pressed={price === p}
                onClick={() => {
                  update({ price: p })
                }}
              >
                {label(p)}
              </button>
            )
          )}
        </div>
        <button
          type="button"
          className="scroll-mode"
          role="switch"
          aria-checked={infinite}
          onClick={() => setInfinite(!infinite)}
        >
          <span aria-hidden="true" />
          Infinite scroll
        </button>
        <SortMenu
          sort={sort}
          onChange={(v) => {
            update({ sort: v })
          }}
        />
        <Toggle.Root
          className="views"
          type="single"
          aria-label="Display"
          value={view}
          onValueChange={(v) => {
            if (v === 'grid' || v === 'list') setView(v)
          }}
        >
          <Toggle.Item value="grid" aria-label="Grid view">
            <LayoutGrid />
          </Toggle.Item>
          <Toggle.Item value="list" aria-label="List view">
            <List />
          </Toggle.Item>
        </Toggle.Root>
      </div>
      {continuous ? (
        <>
          {offset > 0 && (
            <button className="from-start" onClick={() => update({ current: 1 })}>
              Browse from the first result
            </button>
          )}
          <VirtualResults
            ref={focusVirtual}
            key={JSON.stringify([term, price, sort, active, view])}
            rows={rows}
            offset={offset}
            sections={sections}
            view={view}
          />
        </>
      ) : results.length ? (
        <ul className={'results ' + view}>
          {results.map((r) => (
            <Card key={r.url} row={r} section={sections.find((s) => s.id === r.category)!} />
          ))}
        </ul>
      ) : (
        <div className="empty">
          {c.saved && !saved.length ? (
            <>
              <Bookmark />
              <h2>No saved resources yet</h2>
              <p>Use the bookmark on a resource to save it in this browser.</p>
              <a href="/">Browse all resources</a>
            </>
          ) : (
            <>
              <Search />
              <h2>No matching resources</h2>
              {suggestion ? (
                <p>
                  Did you mean{' '}
                  <button onClick={() => update({ query: suggestion })}>{suggestion}</button>?
                </p>
              ) : (
                <p>
                  {term ? 'Try fewer keywords or check the spelling.' : 'Try another price filter.'}
                </p>
              )}
              {price !== 'all' &&
                (c.topic ? (
                  <a href={topicBase + (topicParams.size ? '?' + topicParams : '')}>
                    Remove price filter
                  </a>
                ) : (
                  <button onClick={() => update({ price: 'all' })}>Remove price filter</button>
                ))}
              {term && (
                <button
                  onClick={() => {
                    update({ query: '' })
                    document.querySelector<HTMLInputElement>('.search input')?.focus()
                  }}
                >
                  Reset search
                </button>
              )}
            </>
          )}
        </div>
      )}
      {!continuous && (
        <Pagination
          base={c.base}
          page={active}
          count={count}
          local={local}
          onChange={(n) => {
            update({ current: n })
            main.current?.focus()
            window.scrollTo(0, 0)
          }}
        />
      )}
    </Shell>
  )
}
