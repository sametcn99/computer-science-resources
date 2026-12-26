'use client'

import { feature } from './metrics/client'
import { FacetControls, MatchContext, Highlight } from './facet-controls'
import { validFacets, queryParts } from '../../shared/resource-facets'
import { ResourceSponsor } from './sponsor/resource-sponsor'
import { reportLinks } from './issue-links'
import { Pin } from './pins'
import { Transfer } from './transfer'
import { gridViewClasses, resultsClasses } from './result-classes'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as Select from '@radix-ui/react-select'
import * as Toggle from '@radix-ui/react-toggle-group'
import {
  ArrowDown,
  ArrowDownWideNarrow,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  ArrowRight
} from 'lucide-react'
import type { Collection, CatalogPage } from '../../shared/catalog'
import {
  origin,
  pagePath,
  resourcePath,
  pageSize,
  prices,
  type Entry,
  type NavigationSection
} from './shared'
import { usePreferences } from './store'
import { Shell, Card, label } from './library'
import { BrowsingSwitches } from './browsing-switches'
import { SourceStacks, entryTitle, resourceSource } from './source-stacks'
import { SearchBox } from './search-box'
import { limitQuery } from '../../shared/search'
import Carousel from './carousel'
import { popularPicks } from '../../shared/popular'
import { VirtualResults } from './virtual-results'
import { trackResource, restoreResource, rememberPosition } from './archive-position'
import { activeRanking, resourcePages, type ResourcePage } from './load-resource-rows'
import { SiteLink } from './navigation'
import { Pagination } from './pagination'
import { ResultsSkeleton, Skeleton } from './skeleton'

const srClasses =
  'absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px'
const emptyClasses = `text-center p-[38px_12px] max-700:p-[20px_8px] [&_p]:m-[12px_0] [&_h2]:m-[12px_0] [&_a]:inline-flex [&_a]:text-(--accent)
    [&_button]:text-(--accent) [&_button]:font-[550] [&_button]:text-[13px] [&_button]:min-h-[32px] [&_button]:inline-flex
    [&_button:hover]:[text-decoration:underline] [&>:is(a,button)]:m-[0_10px]`
const sorts = ['Default', 'Name A–Z', 'Name Z–A', 'Popularity']
type Props = {
  collection: Omit<Collection, 'rows'>
  schema: { url: string }
  variant?: 'private' | 'sorted'
  continuation?: string
  initialRows: Entry[]
  initialWindow: CatalogPage['window']
  rowCount: number
  page: number
  sections: NavigationSection[]
  total: number
}
function SortMenu({ sort, onChange }: { sort: string; onChange: (value: string) => void }) {
  return (
    <Select.Root value={sort} onValueChange={onChange}>
      <Select.Trigger
        className="sort flex items-center rounded-[8px] [border:1px_solid_var(--slate-6)] [background:var(--slate-2)] text-(--soft)
          text-[13px] font-medium gap-[9px] h-[36px] p-[0_11px] [&:hover]:[background:var(--slate-3)] [&:hover]:text-(--slate-12)
          [&_svg]:size-[16px] [&_span]:flex max-700:w-[36px] max-700:p-0 max-700:[&_span]:hidden
          max-440:size-[34px] max-359:ml-auto"
        aria-label={'Sort by ' + sort}
      >
        <ArrowDownWideNarrow />
        <Select.Value>{sort}</Select.Value>
        <Select.Icon>
          <ChevronDown />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={6}
          className="menu rounded-[8px] [border:1px_solid_var(--slate-6)] [background:var(--slate-2)] text-(--soft) text-[13px]
            font-medium z-6 p-[4px] min-w-[145px] [box-shadow:0_8px_28px_#0006] [&_svg]:size-[16px]
            [&_[role=option]]:cursor-pointer [&_[role=option]]:flex [&_[role=option]]:justify-between
            [&_[role=option]]:items-center [&_[role=option]]:p-[9px] [&_[role=option]]:rounded-[5px]
            [&_[data-highlighted]]:[outline:none] [&_[data-highlighted]]:text-(--slate-12)
            [&_[data-highlighted]]:[background:var(--slate-4)]"
        >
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

export default function Archive({
  collection: c,
  initialRows,
  schema,
  variant,
  continuation,
  initialWindow,
  rowCount,
  sections,
  page,
  total
}: Props) {
  const { view, setView, saved, snapshots, refresh, infinite, setInfinite, stacked } =
    usePreferences()
  const defaults = {
    query: '',
    tags: [] as string[],
    price: c.price ?? 'all',
    sort: sorts[0],
    current: page,
    savedOnly: false
  }
  const [state, setState] = useState(defaults)
  const [version, setVersion] = useState<string | null>()
  const retried = useRef(false)
  const refreshRanking = useCallback(() => {
    if (retried.current) return
    retried.current = true
    setVersion(undefined)
    activeRanking(true).then(setVersion)
  }, [])
  useEffect(() => {
    let active = true
    activeRanking().then((rank) => {
      if (active) setVersion(rank)
    })
    document.addEventListener('click', trackResource, true)
    return () => {
      active = false
      document.removeEventListener('click', trackResource, true)
    }
  }, [])
  const [showSubtopics, setShowSubtopics] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [searchPage, setSearchPage] = useState<{
    load: ReturnType<typeof resourcePages>
    requested: number
    data: ResourcePage
    description: string
  }>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { query, price, sort, current, savedOnly, tags } = state
  const archiveBase = c.base === '/' ? '/resources' : c.base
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
      const query = limitQuery((params.get('q') ?? '').trim())
      const price = !c.topic && prices.some((p) => p === filter) ? filter! : (c.price ?? 'all')
      const sort = sorts[Number(params.get('sort'))] ?? sorts[0]
      const n = Number(params.get('page'))
      const savedOnly = c.base === '/' && params.get('saved') === '1'
      const tags = [...new Set(params.getAll('tag').filter((tag) => validFacets.has(tag)))].slice(
        0,
        16
      )
      const filtered =
        tags.length ||
        query.trim() ||
        sort !== sorts[0] ||
        price !== (c.price ?? 'all') ||
        savedOnly
      const current =
        Number.isSafeInteger(n) && n > 0
          ? n
          : filtered || location.pathname === archiveBase
            ? 1
            : page
      setState({ query, price, sort, current, savedOnly, tags })
      editing.current = false
    }
    restore()
    setMounted(true)
    window.addEventListener('popstate', restore)
    window.addEventListener('csbuddy:archive', restore)
    return () => {
      window.removeEventListener('csbuddy:archive', restore)
      window.removeEventListener('popstate', restore)
    }
  }, [c, page, archiveBase])
  const term = query.trim()
  const local = !!(
    tags.length ||
    savedOnly ||
    term ||
    price !== (c.price ?? 'all') ||
    sort !== sorts[0]
  )
  const savedUrls = savedOnly ? saved : undefined
  const params = new URLSearchParams({
    collection: c.base,
    q: term,
    price,
    sort: sort === 'Popularity' ? '0' : String(sorts.indexOf(sort))
  })
  for (const tag of tags) params.append('tag', tag)
  if (version && local) params.set('rank', version)
  const key = params.toString()
  const grouped = stacked && !infinite
  const flat = mounted && !stacked && !infinite
  const load = useMemo(
    () => resourcePages(key, savedUrls, grouped, refreshRanking),
    [key, savedUrls, grouped, refreshRanking]
  )
  const snapshot =
    mounted && savedOnly && saved.length === 1 && !tags.length && !term && price === 'all'
      ? snapshots[saved[0]]
      : undefined
  const fresh =
    snapshot &&
    snapshot.catalog === document.body.dataset.catalog &&
    Date.now() - snapshot.at < 86400000
  // Numbered public pages already have their complete grouped editorial window.
  // Flat and virtual views use the original 24-row offsets.
  const reuseFlat =
    flat && !local && current === page && initialWindow.start === (page - 1) * pageSize
  const remote =
    version !== undefined && !reuseFlat && (infinite || flat || local || current !== page)
  const quick: ResourcePage | undefined = fresh
    ? { rows: [snapshot.row], total: 1, page: 1 }
    : reuseFlat
      ? { rows: initialRows.slice(0, pageSize), total: rowCount, page }
      : remote && searchPage?.load === load && searchPage.requested === current
        ? searchPage.data
        : undefined
  // Keep the committed page in place while fetching another page of the same query.
  const displayed =
    quick ??
    (!infinite && !failed && (local || flat) && searchPage?.load === load
      ? searchPage.data
      : undefined)
  const waiting = !displayed && (remote || local || current !== page)
  const ready = mounted && version !== undefined && !waiting
  useEffect(() => {
    if (!ready || !history.state?.returnCard) return
    const observer = new MutationObserver(() => {
      restoreResource()
      if (!history.state?.returnCard) observer.disconnect()
    })
    const timer = setTimeout(() => observer.disconnect(), 5000)
    const frame = requestAnimationFrame(restoreResource)
    if (history.state?.returnCard)
      observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [ready])
  useLayoutEffect(() => {
    if (!quick || pendingPage.current !== current) return
    pendingPage.current = null
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [quick, current])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry repeats the same page request.
  useEffect(() => {
    if (!remote || quick) return
    const controller = new AbortController()
    setFailed(false)
    load(current, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          if (savedUrls && data.rows.length) refresh(data.rows)
          setSearchPage({
            load,
            requested: current,
            data,
            description: (term || c.title) + ' · ' + label(price)
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [remote, quick, load, current, attempt, savedUrls, refresh, term, c.title, price])
  const singleTopic = !c.parent && c.topics?.length === 1 ? c.topics[0].id : undefined
  const group = c.topics?.find((t) => t.id === (c.parent?.id ?? c.topic ?? singleTopic))
  const topicBase = '/resources/' + c.category + '/' + (c.topic ?? singleTopic)
  const unfiltered = singleTopic ? '/resources/' + c.category : topicBase
  const { pricePaths, priceCounts, availablePrices } = c
  const canonicalBase =
    c.price && c.pricePaths
      ? c.pricePaths[c.price]
      : c.topic && (!c.price || c.availablePrices?.length === 1)
        ? unfiltered
        : archiveBase
  const topicParams = new URLSearchParams()
  for (const tag of tags) topicParams.append('tag', tag)
  if (term) topicParams.set('q', term)
  if (sort !== sorts[0]) topicParams.set('sort', String(sorts.indexOf(sort)))
  async function matchingRows(value: string) {
    const params = new URLSearchParams(key)
    params.set('q', value.trim())
    const { rows, total } = await resourcePages(params.toString(), savedUrls)(1)
    return { resources: rows, total }
  }
  const suggestion = displayed?.suggestion
  const resultCount = displayed?.total ?? (savedOnly ? 0 : rowCount)
  const measured = useRef('')
  useEffect(() => {
    if (!term) {
      measured.current = ''
      return
    }
    if (!ready || failed || !displayed || measured.current === term) return
    const timer = setTimeout(() => {
      measured.current = term
      feature(resultCount ? 'search' : 'search_empty')
    }, 600)
    return () => clearTimeout(timer)
  }, [ready, failed, displayed, term, resultCount])
  const count = displayed
    ? (displayed.pageCount ?? Math.ceil(resultCount / pageSize))
    : initialWindow.pageCount
  const active = displayed?.page ?? Math.min(current, count || 1)
  const selectedPrice = prices.find((value) => value === price)
  const priced = selectedPrice && !c.price ? c.picksByPrice?.[selectedPrice] : undefined
  // Keep the collection spotlight available while results load or have no eligible picks.
  const matches = useMemo(
    () =>
      displayed && (term || savedOnly || sort !== sorts[0])
        ? popularPicks(displayed.rows, {}, c.base === '/')
        : [],
    [displayed, term, savedOnly, sort, c.base]
  )
  const picks = matches.length ? matches : priced?.length ? priced : c.picks
  const offset = (active - 1) * pageSize
  const results = displayed?.rows ?? initialRows
  const continuous = infinite && count > 1 && version !== undefined
  const privateList = mounted ? !!(tags.length || term || savedOnly) : variant === 'private'
  const includeList = !local && !continuous && !flat && active === page && (mounted || !variant)
  const structured = useMemo(
    () =>
      includeList
        ? {
            ...schema,
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: initialRows.length,
              itemListElement: initialRows.map((row, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: row.name,
                url: origin + resourcePath(row)
              }))
            }
          }
        : schema,
    [includeList, initialRows, schema]
  )
  const globalSearch =
    '/resources?q=' +
    encodeURIComponent(term) +
    tags.map((t) => '&tag=' + encodeURIComponent(t)).join('') +
    (price === 'all' ? '' : '&price=' + price)
  function update(patch: Partial<typeof state>, typing = false) {
    if (patch.current === undefined) pendingPage.current = null
    if (
      patch.price !== undefined ||
      patch.sort !== undefined ||
      patch.tags !== undefined ||
      patch.savedOnly !== undefined
    )
      feature('filter_apply')
    const next = { ...state, current: 1, ...patch }
    if (
      page > 1 &&
      !next.query.trim() &&
      !next.tags.length &&
      next.price === defaults.price &&
      next.sort === sorts[0] &&
      !next.savedOnly &&
      next.current === 1
    ) {
      location.assign(canonicalBase)
      return
    }
    setState(next)
    const url = new URL(location.href)
    url.pathname = archiveBase
    url.hash = ''
    const params = url.searchParams
    params.delete('tag')
    for (const tag of next.tags) params.append('tag', tag)
    for (const [key, value] of Object.entries({
      saved: next.savedOnly ? '1' : '',
      q: next.query.trim(),
      price: c.topic || next.price === 'all' ? '' : next.price,
      // Keep flat page numbers out of the grouped document redirect.
      sort:
        next.sort === sorts[0] && !(flat && next.current > 1)
          ? ''
          : String(sorts.indexOf(next.sort)),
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
    if (waiting || version === undefined) {
      focusPending.current = true
      return
    }
    if (focusVirtual.current) return focusVirtual.current()
    const first = document.querySelector<HTMLElement>(
      '.results .source-stack details:not([open]) > summary, .results .resource a'
    )
    const target = first ?? main.current
    target?.focus({ preventScroll: true })
    if (target)
      window.scrollTo({
        top:
          scrollY +
          target.getBoundingClientRect().top -
          (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) -
          24,
        behavior: 'instant'
      })
  }, [waiting, version])
  useEffect(() => {
    if (!waiting && version !== undefined && focusPending.current) {
      focusPending.current = false
      focusResults()
    }
  }, [waiting, version, focusResults])
  const filteredView = privateList || !!tags.length
  const promotion = (
    <div className="@container grid grid-cols-1 auto-rows-fr gap-3 mt-[22px] max-620:mt-[14px]">
      <ResourceSponsor />
      {!!picks?.length && <Carousel key={JSON.stringify(picks.map((p) => p.url))} picks={picks} />}
    </div>
  )
  return (
    <Shell
      collection={{ ...c, base: archiveBase }}
      sections={sections}
      total={total}
      searchForm={
        <SearchBox
          archive={{
            title: savedOnly ? 'saved resources' : c.title,
            base: archiveBase,
            price: selectedPrice ?? 'all',
            saved: savedOnly,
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
      <meta
        name="robots"
        content={
          privateList
            ? 'noindex, follow'
            : 'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1'
        }
      />
      {!privateList && <link rel="canonical" href={schema.url} />}
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escape data for the script context.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
      />
      {c.category && !term && (
        <nav
          className="crumbs flex items-center gap-[8px] flex-wrap mb-[15px] text-(--soft) text-[13px] [&_a:hover]:text-(--accent)
            [&_svg]:size-[14px] [&_a]:gap-[8px] [&_span]:wrap-anywhere [&_span]:min-w-0"
          aria-label="Breadcrumb"
        >
          <SiteLink href="/resources">All resources</SiteLink>
          <ChevronRight />
          {c.topic && (
            <>
              <SiteLink href={'/resources/' + c.category}>
                {sections.find((s) => s.id === c.category)?.name}
              </SiteLink>
              <ChevronRight />
            </>
          )}
          {c.parent && (
            <>
              <SiteLink href={'/resources/' + c.category + '/' + c.parent.id}>
                {c.parent.name}
              </SiteLink>
              <ChevronRight />
            </>
          )}
          {c.price && !singleTopic ? (
            <SiteLink href={unfiltered}>{c.title}</SiteLink>
          ) : (
            <span>{c.title}</span>
          )}
          {c.price && (
            <>
              <ChevronRight />
              <span>{label(c.price)}</span>
            </>
          )}
          {active > 1 && (
            <>
              <ChevronRight />
              <span>Page {active}</span>
            </>
          )}
        </nav>
      )}
      <div
        className="heading flex flex-wrap items-center gap-[13px] max-480:gap-1.5 max-440:gap-1 max-440:[&_h1]:text-[20px] max-440:[&_.count]:px-1.5 max-440:[&_.count]:text-xs [.profile_&]:wrap-anywhere [.profile_&]:min-w-0 [.identity_&]:flex-wrap
          [.identity_&]:gap-[8px_14px] [.rss_&>svg]:text-(--accent) [.rss_&>svg]:size-[25px] max-700:[.rss_&]:gap-[9px]"
      >
        <h1 ref={main} tabIndex={-1}>
          {term ? (
            'Search results'
          ) : (
            <>
              {c.price && label(c.price) + ' '}
              {savedOnly ? 'Saved' : c.base === '/' ? 'Computer Science Resources' : c.title}
              {active > 1 && <span className={`sr ${srClasses}`}> – Page {active}</span>}
            </>
          )}
        </h1>
        {waiting ? (
          <Skeleton className="skeleton-pill block-[20px] rounded-[20px]" width={44} />
        ) : (
          <span
            className="count [background:var(--slate-3)] rounded-[20px] text-(--soft) text-[13px] font-[550] p-[2px_10px]
              [font-variant-numeric:tabular-nums] max-700:[.rss_.heading_&]:text-[12px]"
            role="status"
          >
            {resultCount}
            <span className={`sr ${srClasses}`}> results</span>
          </span>
        )}
        <div className="ms-auto flex shrink-0 items-center gap-2 max-440:gap-1 [@media(scripting:_none)]:hidden">
          {!savedOnly && (
            <button
              type="button"
              className="text-xs text-(--accent) min-h-9 min-[701px]:hidden max-[540px]:size-9 max-359:size-8"
              aria-label="Jump to results ↓"
              title="Jump to results"
              onClick={focusResults}
            >
              <span className="max-[540px]:hidden">Jump to results ↓</span>
              <ArrowDown aria-hidden="true" className="min-[540px]:hidden" />
            </button>
          )}
          {savedOnly && <Transfer />}
          {c.base === '/' && (
            <button
              type="button"
              className="saved-filter gap-1.5 min-h-[36px] px-3 rounded-lg border border-solid border-(--slate-6)
                text-[13px] font-medium bg-(--slate-2) hover:bg-(--slate-4) hover:border-(--slate-8)
                aria-pressed:border-(--mint-7) aria-pressed:bg-(--mint-3) aria-pressed:text-(--accent)
                [&_svg]:size-4 aria-pressed:[&_svg]:fill-current max-440:px-2 max-359:px-1.5"
              aria-label="Saved"
              aria-pressed={savedOnly}
              onClick={() => update({ savedOnly: !savedOnly })}
            >
              <Bookmark aria-hidden="true" /> Saved
              {saved.length > 0 && !savedOnly && (
                <span className="text-(--soft) tabular-nums max-480:hidden">{saved.length}</span>
              )}
            </button>
          )}
        </div>
      </div>
      {mounted && !savedOnly && (term || c.topic || !!tags.length) && (
        <Pin
          label={(
            (term || c.title) +
            (tags.length ? ' · ' + tags.join(' · ') : '') +
            (price === 'all' ? '' : ' · ' + label(price))
          ).slice(0, 500)}
        />
      )}
      {!local && active === 1 && c.base === '/' && (
        <p className="mt-2 text-(--soft)">
          Compare coding exercises, courses and labs by goal and cost.
        </p>
      )}
      {!term && c.category && !c.price && active === 1 && (
        <p className="collection-intro text-(--soft) max-w-[82ch] mt-[8px]">{c.description}</p>
      )}
      {!local && active === 1 && c.guide && (
        <section aria-label="Practice path" className="mt-3 text-sm leading-relaxed text-(--soft)">
          <h2 className="font-semibold text-(--slate-12)">{c.guide.title}</h2>
          <p>{c.guide.description}</p>
          {c.topic === 'personal-blogs/systems' && (
            <figure className="my-4 max-w-xl">
              {/* biome-ignore lint/performance/noImgElement: Local, pre-sized illustration. */}
              <img
                className="h-auto w-full"
                width={1280}
                height={720}
                src="/editorial/request-time.webp"
                alt="A 100 ms request uses the CPU for two 20 ms intervals separated by a 60 ms wait for I/O."
              />
              <figcaption className="mt-2">
                A CPU profile alone misses the wait in this example. Which measurement would explain
                the other 60 ms?
              </figcaption>
            </figure>
          )}
          <ol className="mt-2 grid list-decimal gap-x-7 gap-y-1 pl-5 md:grid-cols-3">
            {c.guide.steps.map((step) => (
              <li key={step.slug}>
                <SiteLink
                  className="font-semibold text-(--accent) hover:underline"
                  data-umami-event="resource_open"
                  data-umami-event-placement="guide"
                  data-umami-event-topic={c.topic}
                  data-umami-event-price={step.price}
                  href={'/resource/' + step.slug}
                >
                  {step.name}
                </SiteLink>{' '}
                · {label(step.price)}
                <br />
                {step.task}
              </li>
            ))}
          </ol>
          {c.base === '/resources/interactive/sql-practice' && (
            <SiteLink
              className="mt-3 inline-block text-(--accent) hover:underline"
              href="/resources/interactive/sql-practice/free"
            >
              Practice SELECT, joins and window functions for free
            </SiteLink>
          )}
          {c.topic === 'personal-blogs/ai' && (
            <p className="mt-3">
              To follow a writer, open their resource page and look for{' '}
              <strong>Open original feed</strong> in the RSS section.
            </p>
          )}
          {c.topic === 'personal-blogs' && (
            <p className="mt-3">
              Follow a publisher with an original feed, then{' '}
              <SiteLink
                className="text-(--accent) hover:underline"
                href="/docs/reader#export-followed-publishers-as-opml"
              >
                export your subscriptions as OPML
              </SiteLink>{' '}
              to read them in another app.
            </p>
          )}
        </section>
      )}
      {term && (
        <div
          className="search-context flex items-center gap-[8px] flex-wrap mt-[8px] text-(--soft) wrap-anywhere [&_a]:flex
            [&_a]:items-center [&_a]:gap-[8px] [&_a]:text-(--accent) [&_a]:font-[550] [&_a]:text-[13px] [&_a]:min-h-[32px]
            [&_strong]:text-(--slate-12) [&_strong]:font-medium [&_svg]:w-[16px] [&_a:hover]:[text-decoration:underline]"
        >
          <span>
            {c.base === '/' ? 'All resources' : c.title} · <strong>“{term}”</strong>
          </span>
          {savedOnly && (
            <button
              type="button"
              className="text-(--accent) min-h-8"
              onClick={() => update({ savedOnly: false })}
            >
              Search all resources <ArrowRight />
            </button>
          )}
          {c.category && (
            <SiteLink href={globalSearch}>
              Search all resources <ArrowRight />
            </SiteLink>
          )}
        </div>
      )}
      {!term && group?.subtopics && (
        <nav aria-label={group.name + ' subtopics'} className="mt-4">
          {mounted && (
            <button
              type="button"
              aria-expanded={showSubtopics}
              aria-controls="subtopic-links"
              className="hidden max-700:flex w-full min-h-10 justify-between items-center px-3 border border-(--line) rounded-lg text-sm text-(--accent)"
              onClick={() => setShowSubtopics(!showSubtopics)}
            >
              Browse {group.subtopics.length} subtopics
              <ChevronDown
                aria-hidden="true"
                className={showSubtopics ? 'size-4 rotate-180' : 'size-4'}
              />
            </button>
          )}
          <div
            id="subtopic-links"
            className={
              'flex flex-wrap gap-2 max-700:mt-2 ' +
              (mounted && !showSubtopics ? 'max-700:hidden' : '')
            }
          >
            {[group, ...group.subtopics].map((t) => {
              const id = t === group ? group.id : group.id + '/' + t.id
              return (
                <SiteLink
                  key={id}
                  href={'/resources/' + c.category + '/' + id}
                  aria-current={c.topic === id ? 'page' : undefined}
                  className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-(--line) px-3 py-1 text-[13px] text-(--soft) hover:bg-(--slate-3) hover:text-(--slate-12) aria-[current=page]:border-(--mint-7) aria-[current=page]:bg-(--mint-3) aria-[current=page]:text-(--accent)"
                >
                  {t === group ? 'All' : t.name}
                  <span className="text-xs tabular-nums opacity-80">{t.count}</span>
                </SiteLink>
              )
            })}
          </div>
        </nav>
      )}
      {!term && c.topics && !singleTopic && !c.topic && (
        <nav
          className="topics flex items-center gap-[8px] flex-wrap mt-[18px] [&_a:hover]:[background:var(--slate-3)]
            [&_a:hover]:text-(--slate-12) [&_a[aria-current]]:[background:color-mix(in_srgb,var(--mint-9)_10%,transparent)]
            [&_a[aria-current]]:text-(--accent) [&_a]:h-[34px] [&_a]:p-[0_15px] [&_a]:rounded-[7px] [&_a]:text-[13px]
            [&_a]:font-[520] [&_a]:text-(--soft) [&_a]:[border:1px_solid_var(--line)] [.profile_&_svg]:size-[15px]
            [.profile_&]:mt-[22px] [.profile_&]:pt-[20px] [.profile_&]:[border-top:1px_solid_var(--line)]
            [.profile_&_a]:gap-[8px] [.profile_&_a]:p-0 [.profile_&_a]:[border:0] [.profile_&_a]:h-auto
            [.profile_&_a]:min-h-[28px] [.profile_&_a:hover]:text-(--accent) [.profile_&_a:hover]:[background:none]
            max-800:[.profile_&]:pt-[12px] max-800:[.profile_&]:mt-[15px]"
          aria-label="Topics"
        >
          {c.topics.map((t) => (
            <SiteLink key={t.id} href={'/resources/' + c.category + '/' + t.id}>
              {t.name}
            </SiteLink>
          ))}
        </nav>
      )}
      {!filteredView && promotion}
      {(!savedOnly || saved.length > 0) && (
        <div className="toolbar @container flex items-center gap-x-[14px] gap-y-2 m-[24px_0_21px] flex-wrap max-700:m-[12px_0]">
          <div className="flex flex-auto flex-wrap items-center gap-2 @max-[340px]:gap-1">
            <div
              className="filters flex items-center gap-[5px] mr-auto [&>*:hover]:[background:var(--slate-3)] [&>*:hover]:text-(--slate-12)
            [&>*]:h-[34px] [&>*]:p-[0_15px] [&>*]:rounded-[7px] [&>*]:text-[13px] [&>*]:font-[520] [&>*]:text-(--soft)
            [&>[aria-pressed=true]]:[background:var(--slate-4)] [&>[aria-pressed=true]]:text-(--slate-12)
            [&>[aria-pressed=true]]:[box-shadow:inset_0_0_0_1px_var(--slate-6)] [&>[aria-current]]:[background:var(--slate-4)]
            [&>[aria-current]]:text-(--slate-12) [&>[aria-current]]:[box-shadow:inset_0_0_0_1px_var(--slate-6)]
            max-700:gap-[2px] max-700:[&>*]:p-[0_10px] max-440:[&>*]:text-[12px] max-440:[&>*]:p-[0_7px]
            @max-[340px]:[&>*]:px-[5px]"
              role="group"
              aria-label="Pricing"
            >
              {c.availablePrices?.length === 1 ? (
                <span>All resources are {label(c.availablePrices[0]).toLowerCase()}</span>
              ) : (
                ['all', ...(c.availablePrices ?? prices)].map((p) =>
                  c.topic || singleTopic ? (
                    <SiteLink
                      key={p}
                      href={
                        (p === 'all' ? unfiltered : (c.pricePaths?.[p] ?? topicBase + '/' + p)) +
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
                )
              )}
            </div>
            <SortMenu
              sort={sort}
              onChange={(v) => {
                update({ sort: v })
              }}
            />
            <Toggle.Root
              className="views flex items-center rounded-[8px] [border:1px_solid_var(--slate-6)] [background:var(--slate-2)] text-(--soft)
            text-[13px] font-medium p-[3px] gap-[2px] [&_button:hover]:[background:var(--slate-3)]
            [&_button:hover]:text-(--slate-12) [&_button]:h-[28px] [&_button]:w-[32px] [&_button]:rounded-[5px]
            [&_button[data-state=on]]:[background:var(--slate-5)] [&_button[data-state=on]]:text-(--slate-12)
            max-440:[&_button]:w-[27px] max-440:gap-0 max-440:p-[2px]"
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
          <BrowsingSwitches infinite={infinite} setInfinite={setInfinite} />
        </div>
      )}
      {(!savedOnly || !!saved.length) && (
        <FacetControls
          base={c.base}
          tags={tags}
          change={(tags) => update({ tags })}
          price={price}
          resetPrice={!c.topic ? () => update({ price: 'all' }) : undefined}
        />
      )}
      {snapshot && !fresh && (
        <p role="status">
          Saved {new Date(snapshot.at).toLocaleDateString()} ·{' '}
          {waiting ? 'Checking availability…' : 'No longer listed. Your bookmark is still saved.'}
        </p>
      )}
      {!local &&
        active === 1 &&
        c.price &&
        priceCounts &&
        pricePaths &&
        availablePrices &&
        availablePrices.length > 1 && (
          <aside aria-label="Compare access options" className="mb-4 text-sm text-(--soft)">
            <p>
              {c.price === 'free'
                ? 'These resources offer free access. Some may still require an account.'
                : c.price === 'freemium'
                  ? 'Check which lessons, articles or tools require payment before you start.'
                  : 'Check the current price and access period with the publisher before paying.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 [&_a]:text-(--accent) [&_a]:hover:underline">
              {availablePrices
                .filter((p) => p !== c.price)
                .map((p) => (
                  <SiteLink key={p} href={pricePaths[p]}>
                    {label(p)} {c.title} ({priceCounts[p]})
                  </SiteLink>
                ))}
              <SiteLink href={unfiltered}>See {c.title} across all prices</SiteLink>
            </div>
          </aside>
        )}
      {!local && !flat && !continuous && count > 1 && (
        <nav
          aria-label="Browse results"
          className="mb-3 flex flex-wrap items-center gap-x-4 text-sm text-(--soft) [&_a]:min-h-10 [&_a]:text-(--accent) [&_a:hover]:underline"
        >
          {active > 1 && <SiteLink href={pagePath(canonicalBase, active - 1)}>← Previous</SiteLink>}
          <span>
            Page {active} of {count}
          </span>
          {active < count && (
            <SiteLink href={pagePath(canonicalBase, active + 1)}>
              {continuation && active === page ? 'Continue with ' + continuation : 'Next'} →
            </SiteLink>
          )}
          {[-50, -10, -5, 5, 10, 50].map((delta) => {
            const to = active + delta
            return (
              to > 1 &&
              to < count && (
                <SiteLink
                  key={delta}
                  href={pagePath(canonicalBase, to)}
                  aria-label={'Jump to page ' + to}
                >
                  {delta > 0 ? '+' : ''}
                  {delta}
                </SiteLink>
              )
            )
          })}
        </nav>
      )}
      {c.base === '/' && (
        <noscript>
          <p>Enable JavaScript to filter by resources saved in this browser.</p>
        </noscript>
      )}
      <MatchContext.Provider value={term}>
        {waiting ? (
          failed ? (
            <div className={`empty ${emptyClasses}`} role="alert">
              <p>Couldn’t load resources.</p>
              {snapshot && (
                <p>
                  Last saved {new Date(snapshot.at).toLocaleDateString()} ·{' '}
                  <SiteLink href={'/resource/' + snapshot.row.slug}>{snapshot.row.name}</SiteLink> ·
                  Price unconfirmed
                </p>
              )}
              {searchPage && (
                <details>
                  <summary>Previous results for {searchPage.description}</summary>
                  {searchPage.data.rows.map((row) => (
                    <p key={row.url}>
                      <SiteLink href={'/resource/' + row.slug}>{row.name}</SiteLink>
                    </p>
                  ))}
                </details>
              )}
              <button type="button" onClick={() => setAttempt(attempt + 1)}>
                Retry
              </button>
            </div>
          ) : (
            <ResultsSkeleton view={view} />
          )
        ) : continuous ? (
          <>
            {offset > 0 && (
              <button
                type="button"
                className="from-start text-[13px] text-(--soft) text-center mt-[24px] m-[0_0_16px] [text-decoration:underline]"
                onClick={() => update({ current: 1 })}
              >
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
          <ul
            className={`${resultsClasses} ${view === 'grid' ? gridViewClasses : 'list'}`}
            aria-busy={version === undefined || (remote && !quick)}
          >
            <SourceStacks
              rows={results}
              stacks={displayed ? displayed.stacks : initialWindow.stacks}
              source={resourceSource}
              label={resourceSource}
              title={entryTitle}
              description={(row) => row.description}
              noun="resources"
              compact={(row) => (
                <li key={row.url} data-compact-member className="card p-4 wrap-anywhere">
                  <h2 className="resource">
                    <SiteLink href={resourcePath(row)} className="text-(--accent)">
                      <Highlight text={row.name} />
                    </SiteLink>
                  </h2>
                  <p>
                    <Highlight text={row.description} />
                  </p>
                </li>
              )}
            >
              {(r) => (
                <Card key={r.url} row={r} section={sections.find((s) => s.id === r.category)!} />
              )}
            </SourceStacks>
          </ul>
        ) : (
          <div className={`empty ${emptyClasses}`}>
            {savedOnly && !saved.length ? (
              <>
                <span className="inline-grid place-items-center size-14 rounded-2xl bg-(--mint-3) text-(--accent) [&_svg]:size-6">
                  <Bookmark aria-hidden="true" />
                </span>
                <h2>No saved resources yet</h2>
                <p className="text-(--soft)">
                  Select the bookmark on a resource to keep it in this browser.
                </p>
                <button
                  type="button"
                  className="gap-1"
                  onClick={() => update({ ...defaults, current: 1 })}
                >
                  Browse all resources <ArrowRight aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Search />
                <h2>No matching resources</h2>
                {term.includes(' ') && (
                  <Recovery
                    term={term}
                    requestKey={key}
                    saved={savedUrls}
                    change={(query) => update({ query })}
                  />
                )}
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
                    {term
                      ? 'Try fewer keywords or check the spelling.'
                      : 'Try another price filter.'}
                  </p>
                )}
                {price !== 'all' &&
                  (c.topic ? (
                    <SiteLink href={unfiltered + (topicParams.size ? '?' + topicParams : '')}>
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
                <a
                  className="text-xs text-(--accent) hover:underline"
                  href={reportLinks.search}
                  target="_blank"
                  rel="noreferrer"
                >
                  Report a search problem ↗
                </a>
              </>
            )}
          </div>
        )}
      </MatchContext.Provider>
      {!waiting && !continuous && (
        <Pagination
          base={canonicalBase}
          page={active}
          count={count}
          local={local || flat}
          grouped={grouped}
          canJump={mounted}
          onChange={(n) => {
            if (n === current) return
            pendingPage.current = n
            update({ current: n })
          }}
        />
      )}
      {filteredView && <div className="mt-8">{promotion}</div>}
    </Shell>
  )
}

function Recovery({
  term,
  requestKey,
  saved,
  change
}: {
  term: string
  requestKey: string
  saved?: string[]
  change: (query: string) => void
}) {
  const words = queryParts(term)
  const phrase = words.join(' ')
  const keep = words.filter((w) =>
    /^(no account|free|paid|freemium|beginner|advanced|intermediate|browser|in browser)$/i.test(w)
  )
  const focus =
    words.find((w) =>
      /^(sql|go|rust|css|python|react|docker|java|javascript|postgresql|typescript|kubernetes)$/i.test(
        w
      )
    ) ?? words.find((w) => !keep.includes(w))
  const shorter = [focus, ...keep].filter(Boolean).join(' ')
  const [match, setMatch] = useState<{ key: string; count: number }>()
  useEffect(() => {
    if (saved || !shorter || shorter === phrase) return
    const controller = new AbortController()
    const params = new URLSearchParams(requestKey)
    params.set('q', shorter)
    resourcePages(params.toString())(1, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data.total)
          setMatch({ key: requestKey, count: data.total })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [requestKey, shorter, saved, phrase])
  return (
    <div>
      {match?.key === requestKey && (
        <button type="button" onClick={() => change(shorter)}>
          Try “{shorter}” · {match.count} results
        </button>
      )}
      <p className="flex flex-wrap gap-2 justify-center">
        {[...new Set(words)].map((word) => (
          <button
            key={word}
            className="px-3 bg-(--slate-3) rounded-full"
            type="button"
            aria-label={'Remove ' + word}
            onClick={() => change(words.filter((w) => w !== word).join(' '))}
          >
            {word} ×
          </button>
        ))}
      </p>
    </div>
  )
}
