'use client'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
  resourcesSponsorPath,
  pagePath,
  pageSize,
  prices,
  siteName,
  type Entry,
  type NavigationSection
} from './shared'
import { usePreferences } from './store'
import { Shell, Card, label } from './library'
import { BrowsingSwitches } from './browsing-switches'
import { SourceStacks, entryTitle, resourceSource } from './source-stacks'
import { SearchBox } from './search-box'
import { maxQuery } from '../../shared/search'
import Carousel from './carousel'
import { VirtualResults } from './virtual-results'
import { rememberPosition } from './archive-position'
import { getJson, resourcePages, type ResourcePage } from './load-resource-rows'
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
  total
}: Props) {
  const { view, setView, saved, infinite, setInfinite, stacked } = usePreferences()
  const defaults = { query: '', price: c.price ?? 'all', sort: sorts[0], current: page }
  const [state, setState] = useState(defaults)
  const [version, setVersion] = useState<string | null>(null)
  const [rankingAttempt, retryRanking] = useState(0)
  const refreshRanking = useCallback(() => retryRanking((n) => n + 1), [])
  // Hold one worker publication for every page, source run and virtual window in this archive.
  // biome-ignore lint/correctness/useExhaustiveDependencies: An expired worker publication needs a fresh version.
  useEffect(() => {
    const controller = new AbortController()
    getJson<{ version: string | null }>('/collection-search.json?mode=ranking', controller.signal)
      .then(({ version }) => {
        if (!controller.signal.aborted) setVersion(version)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [rankingAttempt])
  const [mounted, setMounted] = useState(false)
  const [restored, setRestored] = useState(!c.saved)
  const [searchPage, setSearchPage] = useState<{
    load: ReturnType<typeof resourcePages>
    requested: number
    data: ResourcePage
  }>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { query, price, sort, current } = state
  const main = useRef<HTMLHeadingElement>(null)
  const pendingPage = useRef<number | null>(null)
  const editing = useRef(false)
  const focusVirtual = useRef<() => void>(null)
  const focusPending = useRef(false)
  useEffect(() => {
    function restore() {
      pendingPage.current = null
      const params = new URLSearchParams(location.search)
      const filter = params.get('price')
      const query = (params.get('q') ?? '').slice(0, maxQuery)
      const price = !c.topic && prices.some((p) => p === filter) ? filter! : (c.price ?? 'all')
      const sort = sorts[Number(params.get('sort'))] ?? sorts[0]
      const n = Number(params.get('page'))
      const filtered = query.trim() || sort !== sorts[0] || price !== (c.price ?? 'all') || c.saved
      const current =
        Number.isSafeInteger(n) && n > 0 ? n : filtered || location.pathname === c.base ? 1 : page
      setState({ query, price, sort, current })
      editing.current = false
    }
    restore()
    setMounted(true)
    setRestored(true)
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [c, page])
  const term = query.trim()
  const local = !!(c.saved || term || price !== (c.price ?? 'all') || sort !== sorts[0])
  const savedUrls = c.saved ? saved : undefined
  const params = new URLSearchParams({
    collection: c.saved ? '/' : c.base,
    q: term,
    price,
    sort: String(sorts.indexOf(sort))
  })
  if (version) params.set('rank', version)
  const key = params.toString()
  const grouped = mounted && stacked && !infinite
  const load = useMemo(
    () => resourcePages(key, savedUrls, grouped, refreshRanking),
    [key, savedUrls, grouped, refreshRanking]
  )
  const remote = !!version || grouped || local || current !== page
  const quick =
    remote && searchPage?.load === load && searchPage.requested === current
      ? searchPage.data
      : undefined
  // Keep the committed page in place while fetching another page of the same query.
  const displayed =
    quick ??
    (!infinite && !failed && (local || version) && searchPage?.load === load
      ? searchPage.data
      : undefined)
  const waiting = !restored || (remote && !displayed)
  useLayoutEffect(() => {
    if (!quick || pendingPage.current !== current) return
    pendingPage.current = null
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [quick, current])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry repeats the same page request.
  useEffect(() => {
    if (!restored || !remote || quick) return
    const controller = new AbortController()
    setFailed(false)
    load(current, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSearchPage({ load, requested: current, data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [restored, remote, quick, load, current, attempt])
  const topicBase = '/resources/' + c.category + '/' + c.topic
  const topicParams = new URLSearchParams()
  if (term) topicParams.set('q', term)
  if (sort !== sorts[0]) topicParams.set('sort', String(sorts.indexOf(sort)))
  async function matchingRows(value: string) {
    const params = new URLSearchParams(key)
    params.set('q', value.trim())
    const { rows, total } = await resourcePages(params.toString(), savedUrls)(1)
    return { resources: rows, total }
  }
  const suggestion = displayed?.suggestion
  const resultCount = displayed?.total ?? (c.saved ? 0 : rowCount)
  const count = Math.ceil((displayed?.slots ?? resultCount) / pageSize)
  const active = displayed?.page ?? Math.min(current, count || 1)
  const showHighlights = !c.saved && !term && sort === sorts[0] && active === 1
  const selectedPrice = prices.find((value) => value === price)
  const picks = selectedPrice && !c.price ? c.picksByPrice?.[selectedPrice] : c.picks
  const offset = (active - 1) * pageSize
  const results = displayed?.rows ?? initialRows
  const continuous = infinite && count > 1
  const globalSearch = '/?q=' + encodeURIComponent(term)
  function update(patch: Partial<typeof state>, typing = false) {
    if (patch.current === undefined) pendingPage.current = null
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
    if (pendingPage.current !== next.current && window.scrollY > 0) window.scrollTo(0, 0)
  }
  const focusResults = useCallback(() => {
    editing.current = false
    if (waiting) {
      focusPending.current = true
      return
    }
    if (focusVirtual.current) return focusVirtual.current()
    const first = document.querySelector<HTMLAnchorElement>(
      '.results summary, .results .resource a'
    )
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
      {showHighlights && (
        <>
          <SiteLink className="sponsor-card" href={resourcesSponsorPath}>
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
          </SiteLink>
          {!!picks?.length && <Carousel key={price} picks={picks} />}
        </>
      )}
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
        <BrowsingSwitches infinite={infinite} setInfinite={setInfinite} />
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
            key={JSON.stringify([key, active, view, savedUrls, stacked])}
            rows={results}
            total={resultCount}
            load={load}
            offset={offset}
            sections={sections}
            view={view}
          />
        </>
      ) : results.length ? (
        <ul className={'results ' + view} aria-busy={remote && !quick}>
          <SourceStacks
            rows={results}
            source={resourceSource}
            label={resourceSource}
            title={entryTitle}
            description={(row) => row.description}
            noun="resources"
          >
            {(r) => (
              <Card key={r.url} row={r} section={sections.find((s) => s.id === r.category)!} />
            )}
          </SourceStacks>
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
          local={local || !!version}
          onChange={(n) => {
            if (n === current) return
            pendingPage.current = n
            update({ current: n })
          }}
        />
      )}
    </Shell>
  )
}
