'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as Select from '@radix-ui/react-select'
import * as Toggle from '@radix-ui/react-toggle-group'
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  LayoutGrid,
  List,
  Search,
  Terminal,
  ArrowRight
} from 'lucide-react'
import type { Collection } from './catalog'
import {
  contactEmail,
  pagePath,
  pageSize,
  prices,
  siteName,
  type Entry,
  type NavigationSection
} from './shared'
import { usePreferences } from './store'
import { Shell, Card, label } from './library'
import { SearchBox } from './search-box'
import { createSearchIndex, searchRows, suggestName, maxQuery } from './search'
import Carousel from './carousel'
import { VirtualResults } from './virtual-results'
import { rememberPosition } from './archive-position'
import { loadResourceRows } from './load-resource-rows'
import { SiteLink } from './navigation'
import { ResultsSkeleton, Skeleton } from './skeleton'
const sorts = ['Default', 'Name A–Z', 'Name Z–A']
type Props = {
  collection: Omit<Collection, 'rows'>
  initialRows: Entry[]
  rowCount: number
  page: number
  sections: NavigationSection[]
  total: number
  rssCount: number
}
type SearchPage = { key: string; rows: Entry[]; total: number; suggestion?: string }

function scopeRows(rows: Entry[], price: string, saved?: string[]) {
  if (!saved && price === 'all') return rows
  const bookmarks = saved && new Set(saved)
  return rows.filter(
    (row) => (!bookmarks || bookmarks.has(row.url)) && (price === 'all' || price === row.price)
  )
}

function sortRows(rows: Entry[], sort: string) {
  if (sort === sorts[0]) return rows
  const direction = sort === sorts[1] ? 1 : -1
  const names = new Intl.Collator('en')
  return rows.toSorted((a, b) => names.compare(a.name, b.name) * direction)
}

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
      <SiteLink key={title} {...props} href={pagePath(base, n)}>
        {content}
      </SiteLink>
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

export default function Archive({
  collection: c,
  initialRows,
  rowCount,
  sections,
  page,
  total,
  rssCount
}: Props) {
  const { view, setView, saved, infinite, setInfinite } = usePreferences()
  const defaults = { query: '', price: c.price ?? 'all', sort: sorts[0], current: page }
  const [state, setState] = useState(defaults)
  const [restored, setRestored] = useState(!c.saved)
  const [fullRows, setFullRows] = useState<Entry[]>()
  const [searchPage, setSearchPage] = useState<SearchPage>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { query, price, sort, current } = state
  const main = useRef<HTMLHeadingElement>(null)
  const editing = useRef(false)
  const focusVirtual = useRef<() => void>(null)
  const focusPending = useRef(false)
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
    setRestored(true)
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [c, page])
  const term = query.trim()
  const local = !!(c.saved || term || price !== (c.price ?? 'all') || sort !== sorts[0])
  const savedUrls = c.saved ? saved : undefined
  const remoteSearch =
    !!term &&
    !fullRows &&
    !c.saved &&
    !infinite &&
    price === (c.price ?? 'all') &&
    sort === sorts[0]
  const searchKey = new URLSearchParams({
    collection: c.base,
    q: term,
    page: String(current)
  }).toString()
  const quick = remoteSearch && searchPage?.key === searchKey ? searchPage : undefined
  const needsRows =
    !remoteSearch && (c.saved ? saved.length > 0 : local || (infinite && rowCount > pageSize))
  const waiting = !restored || (needsRows && !fullRows) || (remoteSearch && !quick)
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry repeats the request for the same query.
  useEffect(() => {
    if (!remoteSearch || quick) return
    const controller = new AbortController()
    setFailed(false)
    fetch('/collection-search.json?' + searchKey, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not search resources')
        return response.json()
      })
      .then((data) => {
        if (controller.signal.aborted) return
        setSearchPage({ ...data, key: searchKey })
        // Warm advanced controls after the first result page is available.
        void loadResourceRows(c.base).catch(() => {})
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [remoteSearch, quick, searchKey, c.base, attempt])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry repeats the request for the same collection.
  useEffect(() => {
    if (!needsRows || fullRows) return
    let current = true
    setFailed(false)
    loadResourceRows(c.base).then(
      (data) => {
        if (current) setFullRows(data)
      },
      () => {
        if (current) setFailed(true)
      }
    )
    return () => {
      current = false
    }
  }, [c.base, needsRows, fullRows, attempt])
  const topicBase = '/resources/' + c.category + '/' + c.topic
  const topicParams = new URLSearchParams()
  if (term) topicParams.set('q', term)
  if (sort !== sorts[0]) topicParams.set('sort', String(sorts.indexOf(sort)))
  const scoped = useMemo(
    () => fullRows && scopeRows(fullRows, price, savedUrls),
    [fullRows, price, savedUrls]
  )
  const searching = !!term
  const index = useMemo(
    () => scoped && searching && createSearchIndex(scoped, sections),
    [scoped, searching, sections]
  )
  const rows = useMemo(() => {
    if (!needsRows || !scoped) return
    return sortRows(index ? searchRows(index, term) : scoped, sort)
  }, [needsRows, scoped, index, term, sort])
  async function matchingRows(value: string) {
    const available = scoped ?? scopeRows(await loadResourceRows(c.base), price, savedUrls)
    const matches = value.trim()
      ? searchRows(index || createSearchIndex(available, sections), value)
      : available
    return sortRows(matches, sort)
  }
  const suggestion =
    quick?.suggestion ?? (index && rows?.length === 0 ? suggestName(index, term) : undefined)
  const resultCount = quick?.total ?? rows?.length ?? (c.saved ? 0 : rowCount)
  const count = Math.ceil(resultCount / pageSize)
  const active = Math.min(current, count || 1)
  const offset = (active - 1) * pageSize
  const results = quick?.rows ?? rows?.slice(offset, active * pageSize) ?? initialRows
  const continuous = infinite && count > 1 && rows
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
  const focusResults = useCallback(() => {
    editing.current = false
    if (waiting) {
      focusPending.current = true
      return
    }
    if (focusVirtual.current) return focusVirtual.current()
    const first = document.querySelector<HTMLAnchorElement>('.results .resource a')
    const target = first ?? main.current
    target?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    target?.scrollIntoView({ block: 'nearest' })
  }, [waiting])
  useEffect(() => {
    if (!waiting && focusPending.current) {
      focusPending.current = false
      focusResults()
    }
  }, [waiting, focusResults])
  return (
    <Shell
      collection={c}
      sections={sections}
      total={total}
      rssCount={rssCount}
      searchForm={
        <SearchBox
          archive={{
            title: c.title,
            base: c.base,
            saved: c.saved,
            value: query,
            onChange: (value) => update({ query: value }, true),
            onSubmit: focusResults,
            onBlur: () => {
              editing.current = false
              focusPending.current = false
            },
            matches: matchingRows
          }}
        />
      }
    >
      {' '}
      {c.category && !term && (
        <nav className="crumbs" aria-label="Breadcrumb">
          <SiteLink href="/">All resources</SiteLink>
          <ChevronRight />
          {c.topic && (
            <>
              <SiteLink href={'/resources/' + c.category}>
                {sections.find((s) => s.id === c.category)?.name}
              </SiteLink>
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
        {waiting ? (
          <Skeleton
            className={restored ? 'skeleton-pill' : 'skeleton-pill js-skeleton'}
            width={44}
          />
        ) : (
          <span className="count" role="status">
            {resultCount}
            <span className="sr"> results</span>
          </span>
        )}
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
            <SiteLink href={globalSearch}>
              Search all resources <ArrowRight />
            </SiteLink>
          )}
        </div>
      )}
      {!term && c.topics && !c.topic && (
        <nav className="topics" aria-label="Topics">
          {c.topics.map((t) => (
            <SiteLink key={t.id} href={'/resources/' + c.category + '/' + t.id}>
              {t.name}
            </SiteLink>
          ))}
        </nav>
      )}
      {c.picks?.length && !local && active === 1 ? (
        <>
          <a
            className="sponsor-card"
            href={`mailto:${contactEmail}?subject=${encodeURIComponent(siteName + ' sponsorship')}`}
          >
            <span className="sponsor-copy">
              <span className="sponsor-byline">
                <span className="sponsor-mark">
                  <Terminal aria-hidden="true" />
                </span>
                <span>{siteName} Labs</span>
                <span className="sponsor-label">Sponsored preview</span>
              </span>
              <strong>Build a Redis clone from scratch</strong>
              <span className="sponsor-description">
                Put networking, protocol design, and persistence into practice in one project.
              </span>
            </span>
            <span className="sponsor-art" aria-hidden="true">
              <span className="sponsor-art-tile">
                <Database />
              </span>
            </span>
            <span className="sponsor-cta">
              Sponsor this spot <ArrowUpRight aria-hidden="true" />
            </span>
          </a>
          <Carousel picks={c.picks} />
        </>
      ) : null}
      <div className="toolbar">
        <div className="filters" role="group" aria-label="Pricing">
          {['all', ...prices].map((p) =>
            c.topic ? (
              <SiteLink
                key={p}
                href={
                  topicBase +
                  (p === 'all' ? '' : '/' + p) +
                  (topicParams.size ? '?' + topicParams.toString() : '')
                }
                aria-current={price === p ? 'page' : undefined}
              >
                {label(p)}
              </SiteLink>
            ) : (
              <button
                type="button"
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
      {!restored && (
        <noscript>
          <div className="empty">
            <h2>No saved resources yet</h2>
            <p>Enable JavaScript to view resources saved in this browser.</p>
            <SiteLink href="/">Browse all resources</SiteLink>
          </div>
        </noscript>
      )}
      {waiting ? (
        failed ? (
          <div className="empty" role="alert">
            <p>Couldn’t load resources.</p>
            <button type="button" onClick={() => setAttempt(attempt + 1)}>
              Retry
            </button>
          </div>
        ) : (
          <div className={restored ? undefined : 'js-skeleton'}>
            <ResultsSkeleton view={view} />
          </div>
        )
      ) : continuous ? (
        <>
          {offset > 0 && (
            <button type="button" className="from-start" onClick={() => update({ current: 1 })}>
              Browse from the first result
            </button>
          )}
          <VirtualResults
            ref={focusVirtual}
            key={JSON.stringify([term, price, sort, active, view])}
            rows={continuous}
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
              <SiteLink href="/">Browse all resources</SiteLink>
            </>
          ) : (
            <>
              <Search />
              <h2>No matching resources</h2>
              {suggestion ? (
                <p>
                  Did you mean{' '}
                  <button type="button" onClick={() => update({ query: suggestion })}>
                    {suggestion}
                  </button>
                  ?
                </p>
              ) : (
                <p>
                  {term ? 'Try fewer keywords or check the spelling.' : 'Try another price filter.'}
                </p>
              )}
              {price !== 'all' &&
                (c.topic ? (
                  <SiteLink href={topicBase + (topicParams.size ? '?' + topicParams : '')}>
                    Remove price filter
                  </SiteLink>
                ) : (
                  <button type="button" onClick={() => update({ price: 'all' })}>
                    Remove price filter
                  </button>
                ))}
              {term && (
                <button
                  type="button"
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
      {!waiting && !continuous && (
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
