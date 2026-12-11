'use client'

import { gridViewClasses, resultsClasses } from './result-classes'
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

const srClasses =
  'absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px'
const emptyClasses = `text-center p-[80px_12px] [&_p]:m-[12px_0] [&_h2]:m-[12px_0] [&_a]:inline-flex [&_a]:text-(--accent)
    [&_button]:text-(--accent) [&_button]:font-[550] [&_button]:text-[13px] [&_button]:min-h-[32px] [&_button]:inline-flex
    [&_button:hover]:[text-decoration:underline] [&>:is(a,button)]:m-[0_10px]`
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
    <nav
      className="pagination flex items-center justify-center gap-[6px] mt-[30px] [&>*:is(a,button):hover]:[background:var(--slate-3)]
        [&>*:is(a,button):hover]:text-(--slate-12) [&_:is(a,button)]:justify-center [&_:is(a,button)]:min-w-[36px]
        [&_:is(a,button)]:h-[36px] [&_:is(a,button)]:rounded-[7px] [&_[aria-current]]:[background:var(--slate-4)]
        [&_[aria-current]]:text-(--accent) max-700:gap-[2px] max-700:[&_:is(a,button)]:min-w-[31px]"
      aria-label="Pages"
    >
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
        <nav
          className="crumbs flex items-center gap-[8px] flex-wrap mb-[15px] text-(--soft) text-[13px] [&_a:hover]:text-(--accent)
            [&_svg]:size-[14px] [&_a]:gap-[8px] [&_span]:wrap-anywhere [&_span]:min-w-0"
          aria-label="Breadcrumb"
        >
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
      <div
        className="heading flex items-center gap-[13px] [.profile_&]:wrap-anywhere [.profile_&]:min-w-0 [.identity_&]:flex-wrap
          [.identity_&]:gap-[8px_14px] [.rss_&>svg]:text-(--accent) [.rss_&>svg]:size-[25px] max-700:[.rss_&]:gap-[9px]"
      >
        <h1 ref={main} tabIndex={-1}>
          {term ? (
            'Search results'
          ) : (
            <>
              {c.price && label(c.price) + ' '}
              {c.base === '/' ? (
                <>
                  All <span className={`sr ${srClasses}`}>computer science </span>resources
                </>
              ) : (
                c.title
              )}
              {active > 1 && <span className={`sr ${srClasses}`}> – Page {active}</span>}
            </>
          )}
        </h1>
        {waiting ? (
          <Skeleton
            className={
              restored
                ? 'skeleton-pill block-[20px] rounded-[20px]'
                : 'skeleton-pill js-skeleton block-[20px] rounded-[20px] [@media(scripting:_none)]:hidden'
            }
            width={44}
          />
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
      </div>
      {!term && c.category && !c.price && active === 1 && (
        <p className="collection-intro text-(--soft) max-w-[82ch] mt-[8px]">{c.description}</p>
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
          {(c.category || c.saved) && (
            <SiteLink href={globalSearch}>
              Search all resources <ArrowRight />
            </SiteLink>
          )}
        </div>
      )}
      {!term && c.topics && !c.topic && (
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
      {showHighlights && (
        <>
          <SiteLink
            className="sponsor-card relative isolate grid grid-cols-[minmax(0,1fr)_auto] gap-[16px] mt-[22px] p-[17px_20px]
              [border:1px_solid_#46375f] rounded-[13px] [background:linear-gradient(105deg,#191623_30%,#252039_100%)]
              [&::before]:[content:''] [&::before]:absolute [&::before]:inset-0 [&::before]:z-[-1] [&::before]:rounded-[inherit]
              [&::before]:[background:radial-gradient(ellipse_at_78%_45%,#9169c640,transparent_77%)] [&::before]:opacity-[0]
              [&::before]:pointer-events-none [&:is(:hover,:focus-visible)]:border-[#9a7dc9]
              [&:is(:hover,:focus-visible)::before]:opacity-[1] max-620:grid-cols-[minmax(0,1fr)] max-620:gap-[11px]
              max-620:p-[13px_14px] motion-safe:[transition:border-color_200ms_ease]
              motion-safe:[&::before]:[transition:opacity_230ms_ease-out]"
            href={resourcesSponsorPath}
          >
            <span
              className="sponsor-copy grid gap-[6px] min-w-0 [&_strong]:w-fit [&_strong]:text-[#fbf7ff]
                [&_strong]:text-[clamp(17px,2.3vw,22px)] [&_strong]:font-[650] [&_strong]:tracking-[-0.45px]
                [&_strong]:leading-[1.2]"
            >
              <span className="sponsor-byline flex flex-wrap items-center gap-[6px_8px] text-[#ede5fb] text-[12px] font-semibold">
                <span
                  className="sponsor-mark grid place-items-center flex-none [border:1px_solid_#685687] rounded-[6px] [background:#362a4d]
                    text-[#e1ccff] size-[25px] [&_svg]:size-[15px]"
                >
                  <Terminal aria-hidden="true" />
                </span>
                <span>{siteName} Labs</span>
                <span className="sponsor-label p-[2px_7px] [border:1px_solid_#534667] rounded-[4px] text-[#cabbdf] text-[10.5px] font-[550]">
                  Sponsored preview
                </span>
              </span>
              <strong>Build a Redis clone from scratch</strong>
              <span className="sponsor-description max-w-[50ch] text-[#c8bfd7] text-[14px] leading-[1.45]">
                Put networking, protocol design, and persistence into practice in one project.
              </span>
            </span>
            <span
              className="sponsor-art absolute z-[-1] inset-[1px_clamp(135px,14vw,185px)_1px_auto] grid w-[min(31%,320px)]
                place-items-center overflow-hidden pointer-events-none
                [background:radial-gradient(ellipse_at_center,#9169c642,transparent_64%),radial-gradient(circle,#d7b6ff52_1px,transparent_1.3px)_center/13px_13px]
                mask-[linear-gradient(90deg,transparent,#000_30%,#000_70%,transparent)] max-1050:hidden"
              aria-hidden="true"
            >
              <span
                className="sponsor-art-tile grid place-items-center -rotate-12 [border:1px_solid_#aa89d7] rounded-[16px]
                  [background:linear-gradient(145deg,#5b467a,#282037)] text-[#e9d5ff]
                  [box-shadow:inset_0_1px_#ffffff35,3px_4px_#302441,4px_5px_#745c95,7px_8px_#302441,8px_9px_#60497b,0_15px_24px_#130b24aa]
                  size-[70px] [&_svg]:size-[38px] motion-safe:[transition:transform_300ms_cubic-bezier(0.16,1,0.3,1)]
                  motion-safe:[.sponsor-card:is(:hover,:focus-visible)_&]:transform-[translateY(-3px)_rotate(8deg)_scale(1.09)]"
              >
                <Database />
              </span>
            </span>
            <span
              className="sponsor-cta inline-flex items-center [justify-self:start] gap-[6px] p-[8px_11px] [border:1px_solid_#d9c3fb]
                rounded-[7px] [background:#d9c3fb] text-[#26143c] text-[13px] font-[650]
                [.sponsor-card:is(:hover,:focus-visible)_&]:[background:#ede0ff] [&_svg]:size-[15px]
                motion-safe:[transition:background-color_180ms_ease] motion-safe:[&_svg]:[transition:transform_180ms_ease-out]
                motion-safe:[.sponsor-card:is(:hover,:focus-visible)_&_svg]:transform-[translate(2px,-2px)]
                motion-safe:[.sponsor-card:active_&_svg]:transform-[scale(0.9)]"
            >
              Sponsor this spot <ArrowUpRight aria-hidden="true" />
            </span>
          </SiteLink>
          {!!picks?.length && <Carousel key={price} picks={picks} />}
        </>
      )}
      <div
        className="toolbar flex items-center gap-[14px] m-[24px_0_21px] flex-wrap max-700:gap-[8px] max-700:m-[16px_0]
          max-440:flex-wrap [@media(max-width:_1050px)_and_(min-width:_951px),(max-width:_760px)]:flex-wrap
          [.rss_&]:flex-wrap [.rss_&]:gap-[8px_12px] [.rss_&]:m-[18px_0_16px]"
      >
        <div
          className="filters flex items-center gap-[5px] mr-auto [&>*:hover]:[background:var(--slate-3)] [&>*:hover]:text-(--slate-12)
            [&>*]:h-[34px] [&>*]:p-[0_15px] [&>*]:rounded-[7px] [&>*]:text-[13px] [&>*]:font-[520] [&>*]:text-(--soft)
            [&>[aria-pressed=true]]:[background:var(--slate-4)] [&>[aria-pressed=true]]:text-(--slate-12)
            [&>[aria-pressed=true]]:[box-shadow:inset_0_0_0_1px_var(--slate-6)] [&>[aria-current]]:[background:var(--slate-4)]
            [&>[aria-current]]:text-(--slate-12) [&>[aria-current]]:[box-shadow:inset_0_0_0_1px_var(--slate-6)]
            max-700:gap-[2px] max-700:[&>*]:p-[0_10px] max-440:[&>*]:text-[12px] max-440:[&>*]:p-[0_7px]
            max-359:w-full [@media(max-width:_1050px)_and_(min-width:_951px),(max-width:_760px)]:w-full [.rss_&]:gap-[2px]
            [.rss_&]:w-auto [.rss_&]:mr-0 [.rss_&>button]:h-[34px] [.rss_&>button]:px-[10px] max-440:[.rss_&]:gap-0"
          role="group"
          aria-label="Pricing"
        >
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
      {!restored && (
        <noscript>
          <div className={`empty ${emptyClasses}`}>
            <h2>No saved resources yet</h2>
            <p>Enable JavaScript to view resources saved in this browser.</p>
            <SiteLink href="/">Browse all resources</SiteLink>
          </div>
        </noscript>
      )}
      {waiting ? (
        failed ? (
          <div className={`empty ${emptyClasses}`} role="alert">
            <p>Couldn’t load resources.</p>
            <button type="button" onClick={() => setAttempt(attempt + 1)}>
              Retry
            </button>
          </div>
        ) : (
          <div className={restored ? undefined : 'js-skeleton [@media(scripting:_none)]:hidden'}>
            <ResultsSkeleton view={view} />
          </div>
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
          aria-busy={remote && !quick}
        >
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
        <div className={`empty ${emptyClasses}`}>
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
