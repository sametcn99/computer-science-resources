'use client'
import { useDeviceOption } from '../discovery/device'
import { enabled } from '../discovery/features'
import { useProfile } from '../profile/state'
import { PublisherCalendar } from '../discovery/calendar'
import { StoryCopies } from './story-copies'
import { useRssTools } from '../webmcp/use-rss-tools'
import { Follow } from '../profile/follow'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Mail,
  MailOpen,
  Pause,
  Play,
  Rss,
  Search,
  X
} from 'lucide-react'
import { Display, FeedActions, UnreadAction } from './reader-tools'
import { Shell } from '../library'
import { PostContext } from './post-context'
import { FeedResults } from './feed-results'
import { report } from './events'
import { ArticleDetails, Share } from './article-actions'
import { Mark } from '../mark'
import { pageSize, referralUrl, type NavigationSection } from '../shared'
import { ResultsSkeleton, Skeleton } from '../skeleton'
import { activity, topicLabel, type Post } from '../../../shared/rss/posts'
import { focusAfterRemoval } from '../archive-position'
import { useFeed } from './use-feed'
import { filterSaved } from '../discovery/picker'
import { limitQuery } from '../../../shared/search'
import { usePreferences } from '../store'
import { gridPosts } from './grid-posts'
import { groupedLength } from '../../../shared/source-runs'
import { useReader } from './state'
import { SourceStatus } from '../profile/subscriptions'
import { QueueButton } from '../profile/queue'
import { Organize, articleReference } from '../profile/organize'
import { ActiveFilters, FeedControls } from './filter-controls'
import { defaults, filterParams, maxFilterLength, readFilters, tabs, type Filters } from './filters'

const srClasses =
  'absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px'
const emptyClasses = `text-center p-[80px_12px] [&_p]:m-[12px_0] [&_h2]:m-[12px_0] [&_a]:inline-flex [&_a]:text-(--accent)
    [&_button]:text-(--accent) [&_button]:font-[550] [&_button]:text-[13px] [&_button]:min-h-[32px] [&_button]:inline-flex
    [&_button:hover]:[text-decoration:underline] [&>:is(a,button)]:m-[0_10px]`

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const fullDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'UTC'
})
function age(date: string, now: number) {
  const minutes = Math.floor((Date.parse(date) - now) / 60000)
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute')
  if (Math.abs(minutes) < 1440) return relative.format(Math.trunc(minutes / 60), 'hour')
  if (Math.abs(minutes) < 43200) return relative.format(Math.trunc(minutes / 1440), 'day')
  return date.slice(0, 10)
}

function orderPosts(posts: Post[], oldest: boolean) {
  const direction = oldest ? 1 : -1
  return posts.toSorted((a, b) =>
    !a.published
      ? Number(!!b.published)
      : !b.published
        ? -1
        : direction * a.published.localeCompare(b.published)
  )
}

function filtersFromUrl(params: URLSearchParams) {
  const parsed = readFilters(params)
  while (filterParams(parsed).toString().length > maxFilterLength) {
    if (parsed.sources.length) parsed.sources.pop()
    else parsed.topics.pop()
  }
  return parsed
}

export default function Reader({
  schema,
  connections,
  discord,
  telegram,
  initial,
  seed,
  sourceCount,
  updated: initialUpdated,
  version,
  topics,
  sections,
  total,
  rssCount
}: {
  schema: Record<string, unknown>
  connections?: string
  discord?: string
  telegram?: string
  initial: Post[]
  seed?: { extra: Post[]; next: number | null }
  sourceCount: number
  updated: string
  version: string
  topics: string[]
  sections: NavigationSection[]
  total: number
  rssCount: number
}) {
  const [now, setNow] = useState(Date.parse(initialUpdated) || 0)
  const paramsFromUrl = useSearchParams()
  const [filters, setFilters] = useState(() =>
    filtersFromUrl(paramsFromUrl ?? new URLSearchParams())
  )
  const [original, setOriginal] = useState<Filters>()
  useRssTools(filters, (next) => {
    if (original || document.querySelector('[role=dialog]')) return false
    setOriginal(filters)
    setFilters(next)
    setLimit(pageSize)
    return true
  })
  const { tab, query, topics: selectedTopics, sources: selectedSources, oldest } = filters
  const stackPreference = usePreferences((state) => state.stacked)
  const storyMode = useDeviceOption('stories') === '1' && enabled('stories') && !stackPreference
  const canGroup = tab === 'All' || tab === 'Unread'
  const storyPrefs = useProfile((s) => (storyMode && canGroup && s.ready ? s.prefs : undefined))
  const [needSources, setNeedSources] = useState(false)
  const [paused, setPaused] = useState(false)
  const [mounted, setMounted] = useState(false)
  // A single publisher filter should open directly on its articles.
  // Match the first grouped client layout whenever a complete bounded seed is available.
  const stacked = (mounted || !!seed) && stackPreference && selectedSources.length !== 1
  const [limit, setLimit] = useState(pageSize)
  const input = useRef<HTMLInputElement>(null)
  const nextPage = useRef<HTMLButtonElement>(null)
  const { saved, read, mark, save, view, infinite, setInfinite } = useReader()
  const resetLimit = useCallback(() => setLimit(pageSize), [])
  useEffect(() => {
    setMounted(true)
    useReader.persist?.rehydrate()
    function restoreFilters() {
      setOriginal(undefined)
      setFilters(filtersFromUrl(new URLSearchParams(location.search)))
      setLimit(pageSize)
    }
    window.addEventListener('popstate', restoreFilters)
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('popstate', restoreFilters)
    }
  }, [])
  const readSet = useMemo(() => new Set(read), [read])
  const savedSet = useMemo(() => new Set(saved.map((p) => p.url)), [saved])
  // Freeze the cutoff across requests for a single selection so cursors stay consistent.
  const since = useMemo(
    () =>
      filters.days ? new Date(Date.now() - Number(filters.days) * 86400000).toISOString() : '',
    [filters.days]
  )
  const params = filterParams(filters, since)
  const isSaved = tab === 'Saved'
  const feed = useFeed(
    initial,
    version,
    rssCount,
    params.toString(),
    limit,
    tab === 'Unread' && read.length ? readSet : undefined,
    isSaved,
    stacked,
    needSources || selectedSources.length > 0,
    seed,
    infinite ? resetLimit : undefined,
    storyPrefs
  )
  const updated = feed.latest.updated || initialUpdated
  const sources = useMemo(
    () =>
      [
        ...new Map([
          ...saved.map((p) => [p.source.url, p.source.name] as const),
          ...(feed.facets?.sources ?? [])
        ])
      ].sort((a, b) => a[1].localeCompare(b[1], 'en')),
    [saved, feed.facets]
  )
  const active = feed.facets?.sources.length ?? sourceCount
  const local = useMemo(() => {
    if (!isSaved) return []
    return orderPosts(filterSaved(saved, filters, since), oldest)
  }, [saved, isSaved, filters, since, oldest])
  const filtered = isSaved ? local : (feed.page?.rows ?? [])
  const sponsoredLimit =
    tab === 'All' && view === 'grid' && feed.page?.next != null ? feed.page.limit : undefined
  const visiblePosts = useMemo(() => {
    if (!isSaved) {
      const posts = filtered.filter((p) => !p.expiresAt || p.expiresAt > now)
      return sponsoredLimit ? gridPosts(posts, sponsoredLimit, stacked) : posts
    }
    const end = stacked ? groupedLength(filtered, limit, (post) => post.source.url) : limit
    return filtered.slice(0, end)
  }, [filtered, limit, isSaved, stacked, now, sponsoredLimit])
  const listed =
    tab === 'All' &&
    !oldest &&
    !since &&
    !query &&
    !selectedTopics.length &&
    !selectedSources.length &&
    visiblePosts.length > 0 &&
    visiblePosts.length <= 96 &&
    !(
      mounted &&
      stacked &&
      visiblePosts.some((post, i) => post.source.url === visiblePosts[i - 1]?.source.url)
    )
  const structured = listed
    ? {
        ...schema,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: visiblePosts.map((post, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: post.title,
            url: post.url
          }))
        }
      }
    : schema
  const matches = isSaved ? local.length : (feed.page?.total ?? 0)
  const status = isSaved ? 'ready' : feed.error ? 'error' : feed.loading ? 'loading' : 'ready'
  const waitingForFilter = status === 'loading' && !feed.page
  const canLoadMore =
    status === 'ready' && (isSaved ? visiblePosts.length < matches : feed.page?.next != null)
  const loadMore = useCallback(() => {
    // The observer and keyboard activation can both arrive for the same page.
    setLimit((value) => (value === limit ? value + pageSize : value))
  }, [limit])
  useEffect(() => {
    const button = nextPage.current
    if (
      paused ||
      !infinite ||
      !canLoadMore ||
      !button ||
      typeof IntersectionObserver === 'undefined'
    )
      return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        loadMore()
      },
      { rootMargin: '0px 0px 240px' }
    )
    observer.observe(button)
    return () => observer.disconnect()
  }, [paused, infinite, canLoadMore, loadMore])
  function apply(patch: Partial<Filters>, replace = false) {
    const next = { ...filters, ...patch }
    const params = filterParams(next)
    if (params.toString().length > maxFilterLength) return
    if (original) {
      setFilters(next)
      setLimit(pageSize)
      return
    }
    const url = new URL(location.href)
    url.search = params.toString()
    if (url.href !== location.href) {
      if (replace) history.replaceState(null, '', url)
      else history.pushState(null, '', url)
    }
    setFilters(next)
    setLimit(pageSize)
  }
  const header = useRef<HTMLDivElement>(null)
  const [pastHeader, setPastHeader] = useState(false)
  useEffect(() => {
    if (!infinite || !header.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) =>
      setPastHeader(entry.boundingClientRect.bottom < 0)
    )
    observer.observe(header.current)
    return () => observer.disconnect()
  }, [infinite])
  const articleTotal = feed.page?.articleTotal ?? matches
  const bulk = {
    count: articleTotal,
    disabled:
      status !== 'ready' ||
      feed.marking ||
      !matches ||
      (articleTotal === filtered.length && filtered.every((p) => readSet.has(p.url))) ||
      (!isSaved && !!feed.knownKeys?.length && feed.knownKeys.every(([, url]) => readSet.has(url))),
    run: () => {
      if (isSaved || articleTotal === filtered.length)
        mark(
          filtered.map((p) => p.url),
          true,
          true
        )
      else void feed.markAll(mark)
    }
  }
  const availableTopics = [
    ...new Set([...topics, ...(feed.facets?.topics.map((t) => t.name) ?? [])])
  ]
  const controls = {
    sourcesReady: !!feed.facets,
    sourceFailure: feed.sourceError,
    retrySources: feed.retry,
    onSources: () => setNeedSources(true),
    filters,
    topics,
    sources,
    apply
  }
  return (
    <Shell
      collection={{ base: '/rss' }}
      sections={sections}
      total={total}
      rssCount={feed.latest.count}
      searchForm={
        <div
          className="search flex items-center [background:var(--slate-2)] [border:1px_solid_var(--slate-6)] h-[40px] p-[0_12px] gap-[10px]
            rounded-[9px] flex-1 min-w-0 max-w-[530px] text-(--soft) relative focus-within:[outline:2px_solid_var(--accent)]
            focus-within:outline-offset-[3px] [&_input]:text-(--slate-12) [&_input]:w-full [&_input]:min-w-0
            [&_input]:[outline:none] [&_input::placeholder]:text-(--soft) [&_button]:min-w-[28px] [&_button]:h-[32px]
            [&_input::-webkit-search-cancel-button]:hidden max-700:max-w-none max-700:[&_input]:text-[16px]"
        >
          <Search />
          <input
            type="search"
            aria-label="Search articles"
            ref={input}
            placeholder="Search articles or sources…"
            value={query}
            onChange={(e) => apply({ query: limitQuery(e.target.value) }, true)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                apply({ query: '' }, true)
                input.current?.focus()
              }}
            >
              <X />
            </button>
          )}
        </div>
      }
    >
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escape data for the script context.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
      />
      <div
        className="rss [&_[data-read=true]_h2]:text-(--soft) [&_[data-read=false]_h2::before]:[content:'']
          [&_[data-read=false]_h2::before]:inline-block [&_[data-read=false]_h2::before]:m-[0_8px_2px_0]
          [&_[data-read=false]_h2::before]:rounded-[50%] [&_[data-read=false]_h2::before]:[background:var(--accent)]
          [&_[data-read=false]_h2::before]:size-[7px]"
      >
        <div className="rss-header @container mb-[18px]" ref={header}>
          <div className="heading flex flex-wrap items-center gap-2.5 @max-[491px]:gap-1.5 [&>svg]:text-(--accent) [&>svg]:size-6 @max-[491px]:[&>svg]:size-5 @max-[491px]:[&_h1]:text-[22px] @max-[300px]:[&_h1]:text-[19px]">
            <Rss />
            <h1>RSS Feed</h1>
            <span
              className="count [background:var(--slate-3)] rounded-[20px] text-(--soft) text-[13px] font-[550] p-[2px_10px]
              [font-variant-numeric:tabular-nums] @max-[491px]:text-[11px] @max-[491px]:px-1.5"
              aria-live="polite"
            >
              {status === 'error' && !feed.page ? (
                'Unavailable'
              ) : status === 'loading' && tab !== 'Saved' ? (
                <>
                  <Skeleton className="js-skeleton [@media(scripting:_none)]:hidden" width={54} />
                  <noscript>{rssCount.toLocaleString('en')} posts</noscript>
                </>
              ) : storyPrefs ? (
                matches.toLocaleString('en') +
                (matches === 1 ? ' story' : ' stories') +
                ' · ' +
                articleTotal.toLocaleString('en') +
                (articleTotal === 1 ? ' post' : ' posts')
              ) : (
                matches.toLocaleString('en') + (matches === 1 ? ' post' : ' posts')
              )}
            </span>
            <FeedActions
              telegram={telegram}
              discord={discord}
              action={tab === 'Unread' ? undefined : bulk}
              connection={
                connections
                  ? {
                      ...controls,
                      topics: availableTopics,
                      posts: visiblePosts,
                      demo: connections === 'demo'
                    }
                  : undefined
              }
            />
          </div>
          <p className="collection-intro mt-1 text-[13px] text-(--soft) @max-[491px]:text-[12px]">
            {isSaved ? (
              'Saved in this browser'
            ) : (
              <>
                Last 30 days · {active.toLocaleString('en')} {active === 1 ? 'source' : 'sources'} ·{' '}
                {updated ? (
                  <time dateTime={updated} title={updated}>
                    Updated {age(updated, now).replace(/ minutes? /, ' min ')}
                  </time>
                ) : (
                  'Waiting for the first update'
                )}
              </>
            )}
          </p>
          {original && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-solid border-(--violet-7) bg-(--violet-2) p-3 [&_button]:min-h-9 [&_button]:rounded-lg [&_button]:px-3 [&_button]:bg-(--violet-4)">
              <span role="status" className="mr-auto">
                Agent preview · Temporary filters
              </span>
              <button
                type="button"
                onClick={() => {
                  setFilters(original)
                  setOriginal(undefined)
                  setLimit(pageSize)
                }}
              >
                Undo preview
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = new URL(location.href)
                  url.search = filterParams(filters).toString()
                  history.pushState(null, '', url)
                  setOriginal(undefined)
                }}
              >
                Keep filters
              </button>
            </div>
          )}
          <div className="toolbar mt-3.5 mb-2.5 flex flex-wrap items-center justify-between gap-2.5 border-0 border-t border-solid border-(--line) pt-3.5 @max-[491px]:my-1.5 @max-[491px]:gap-1.5 @max-[491px]:pt-2">
            <fieldset
              aria-label="Reading mode"
              className="filters min-inline-0 border-0 m-0 p-0 flex flex-wrap gap-0.5 text-[13px] font-medium text-(--soft) @max-[685px]:w-full @max-[491px]:text-[12px]
            [&>button]:min-h-[34px] [&>button]:rounded-[7px] [&>button]:px-2.5 [&>button:hover]:bg-(--slate-3) [&>button:hover]:text-(--slate-12)
            [&>button[aria-pressed=true]]:bg-(--slate-4) [&>button[aria-pressed=true]]:text-(--slate-12) [&>button[aria-pressed=true]]:[box-shadow:inset_0_0_0_1px_var(--slate-6)]
            @max-[830px]:[&>button]:px-1.5 @max-[685px]:[&>button]:flex-auto @max-[360px]:[&>button]:px-1 @max-[491px]:[&>button]:min-h-[44px] pointer-coarse:[&>button]:min-h-[44px]"
            >
              {tabs.map((label) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={tab === label}
                  onClick={() => apply({ tab: label })}
                >
                  {label === 'Most Read' ? 'Most Opened' : label}
                </button>
              ))}
            </fieldset>
            <div
              className="rss-options ml-auto flex flex-wrap items-center gap-1.5 @max-[685px]:w-full @max-[360px]:gap-1
            [&>button]:min-h-[34px] [&>button]:gap-1.5 [&>button]:rounded-lg [&>button]:border [&>button]:border-solid [&>button]:border-(--slate-6) [&>button]:bg-(--slate-2) [&>button]:px-2.5 [&>button]:text-[13px] [&>button:hover]:bg-(--slate-4)
            [&>button[aria-expanded=true]]:border-(--mint-8) [&>button[aria-expanded=true]]:bg-(--mint-3)
            [&_svg]:size-4 @max-[830px]:[&>button]:px-2 @max-[685px]:[&>button]:flex-auto @max-[491px]:[&>button]:px-1 @max-[491px]:[&>button]:gap-1 @max-[491px]:[&>button]:text-[12px]
            @max-[491px]:[&>button]:min-h-[44px] @max-[491px]:[&>button]:min-w-[44px] pointer-coarse:[&>button]:min-h-[44px] pointer-coarse:[&>button]:min-w-[44px]"
            >
              <FeedControls
                {...controls}
                topics={[
                  ...new Set([
                    ...availableTopics,
                    ...saved.map((p) => p.source.topic),
                    ...selectedTopics
                  ])
                ]}
              />
              <Display
                storiesAvailable={canGroup}
                reset={resetLimit}
                single={selectedSources.length === 1}
                setInfinite={(value) => {
                  setPaused(false)
                  setInfinite(value)
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
            <ActiveFilters {...controls} />
            {(tab === 'Unread' || infinite) && (
              <div className="ml-auto flex flex-wrap items-center gap-2 text-(--soft)">
                {infinite && (
                  <button
                    type="button"
                    className="min-h-9 gap-1.5 px-2 text-[13px] hover:text-(--accent) max-700:min-h-[44px]"
                    title={paused ? 'Resume scrolling' : 'Stop after this batch'}
                    aria-pressed={paused}
                    onClick={() => setPaused(!paused)}
                  >
                    {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                    {paused ? 'Resume scrolling' : 'Pause scrolling'}
                  </button>
                )}
                {tab === 'Unread' && <UnreadAction action={bulk} />}
              </div>
            )}
          </div>
        </div>
        {infinite && pastHeader && (
          <button
            type="button"
            aria-label="Back to filters"
            className="fixed right-4 bottom-4 z-2 size-[44px] rounded-full border border-solid border-(--slate-7) bg-(--slate-3) shadow-lg hover:text-(--accent)"
            onClick={() => {
              window.scrollTo(0, 0)
              document.getElementById('rss-filters')?.focus({ preventScroll: true })
            }}
          >
            <ArrowUp aria-hidden="true" />
          </button>
        )}
        {selectedSources.length === 1 && !isSaved && (
          <PublisherCalendar publisher={selectedSources[0]} />
        )}
        {feed.newer && (
          <button
            type="button"
            className="mb-3 text-(--accent)"
            onClick={() => {
              resetLimit()
              window.scrollTo(0, 0)
              feed.refresh()
            }}
          >
            New feed available · Refresh from the top
          </button>
        )}
        {status === 'loading' && tab !== 'Saved' && !waitingForFilter && (
          <span
            className={`sr js-skeleton [@media(scripting:_none)]:hidden ${srClasses}`}
            role="status"
          >
            Loading articles…
          </span>
        )}
        {status === 'error' && (
          <div className={`empty ${emptyClasses}`} role="alert">
            Couldn’t load articles.{' '}
            <button type="button" onClick={feed.retry}>
              Retry
            </button>
          </div>
        )}
        {waitingForFilter ? (
          <ResultsSkeleton feed view={view} />
        ) : (
          <FeedResults
            key={JSON.stringify([tab, params.toString(), feed.latest.version])}
            posts={visiblePosts}
            stacked={stacked}
            sponsor={tab === 'All'}
            view={view}
          >
            {(post) => {
              const { url, title, source, published, summary } = post
              const copies = feed.page?.copies?.get(url)
              const posted = published ? age(published, now) : ''
              const publishedAt = published ? fullDate.format(new Date(published)) + ' UTC' : ''
              const seen = readSet.has(url)
              const marked = savedSet.has(url)
              const active = post.articleId && (post.expiresAt ?? 0) > now
              const open = () => {
                mark([url], true)
                if (active) report(post, tab === 'Most Read' ? 'most_read' : 'reader')
              }
              const action = seen ? 'Mark as unread' : 'Mark as read'
              return (
                <li
                  className="card flex relative flex-col min-w-0 [background:var(--slate-2)] p-[20px] [border:1px_solid_var(--line)]
                    rounded-[13px] [transition:background_0.15s,border-color_0.15s] [&:hover]:border-(--slate-7)
                    [&:hover]:[background:color-mix(in_srgb,var(--slate-2)_75%,var(--slate-3))] [&_:is(h2,h3)]:text-[16px]
                    [&_:is(h2,h3)]:leading-[1.35] [&_:is(h2,h3)]:font-[620] [&_:is(h2,h3)]:tracking-[-0.35px]
                    [&_:is(h2,h3)]:wrap-anywhere [&_:is(h2,h3)_svg]:ml-[5px]
                    [&_:is(h2,h3)_svg]:text-[#969ca4] [&_:is(h2,h3)_svg]:align-[-2px] [&_:is(h2,h3)_svg]:size-[15px]
                    [&_:is(h2,h3)_a::after]:[content:''] [&_:is(h2,h3)_a::after]:absolute [&_:is(h2,h3)_a::after]:inset-0
                    [&_:is(h2,h3)_a::after]:rounded-[13px] [&_:is(h2,h3)_a:focus-visible]:[outline:0]
                    [&_:is(h2,h3)_a:focus-visible::after]:[outline:2px_solid_var(--accent)]
                    [&_:is(h2,h3)_a:focus-visible::after]:outline-offset-2 [&_p]:text-(--soft) [&_p]:text-[13.5px]
                    [&_p]:leading-[1.6] [&_p]:m-[15px_0_22px] [&_p]:wrap-anywhere [.list_&]:grid [.list_&]:grid-cols-[1fr_auto]
                    [.list_&]:gap-x-[20px] [.list_&]:p-[16px_60px_16px_18px] [.list_&_p]:col-1 [.list_&_p]:m-[5px_0_0_44px]
                    max-950:[.list_&]:flex max-950:[.list_&]:p-[17px] max-700:p-[18px]
                    max-700:[&_p]:m-[12px_0_17px] max-700:[&_p]:text-[14px] max-700:[.list_&_p]:ml-0
                    max-700:[.list_&]:p-[10px_14px] [.rss_&_p]:m-[9px_0_0] [.rss_&_p]:line-clamp-2 [.rss_&]:pb-[10px]
                    [.rss_.results:not(.grid-view)_&]:grid [.rss_.results:not(.grid-view)_&]:grid-cols-[minmax(0,1fr)_auto]
                    [.results[data-view=list]_&]:[grid-template-areas:'source_source'_'title_details'_'summary_details']
                    [.results[data-view=compact]_&]:[grid-template-areas:'source_details'_'title_details']
                    [.rss_.results:not(.grid-view)_&]:items-center [.rss_.results:not(.grid-view)_&]:gap-[5px_16px]
                    [.rss_.results:not(.grid-view)_&]:p-[12px_16px] [.rss_.results:not(.grid-view)_&_p]:[grid-area:summary]
                    [.rss_.results:not(.grid-view)_&_p]:m-0 [.rss_.results[data-view=compact]_&_h2]:text-[14px]
                    [.rss_.results:not(.grid-view)_&_h2]:[grid-area:title]
                    max-700:[.rss_.results:not(.grid-view)_&]:grid-cols-[minmax(0,1fr)]
                    max-700:[.results[data-view=list]_&]:[grid-template-areas:'source'_'title'_'summary'_'details']
                    max-700:[.results[data-view=compact]_&]:[grid-template-areas:'source'_'title'_'details']"
                  key={url}
                  data-read={seen}
                  data-post-url={url}
                >
                  <div
                    className="resource flex min-w-0 items-center gap-[10px] [.grid-view_&]:mb-[16px]
                      [&_strong]:block [&_strong]:text-[13px] [&_strong]:font-[550] [&_strong]:truncate
                      [&_time]:block [&_time]:mt-px [&_time]:text-[12px] [&_time]:text-(--soft)
                      [.results:not(.grid-view)_&]:[grid-area:source] [.results:not(.grid-view)_&>div]:flex
                      [.results:not(.grid-view)_&>div]:items-baseline [.results[data-view=list]_&>div]:flex-wrap [.results:not(.grid-view)_&>div]:gap-x-[8px]
                      [.results:not(.grid-view)_&_time]:m-0
                      [.results:not(.grid-view)_&_:is(.brand,.initial)]:text-[13px]
                      [.results:not(.grid-view)_&_:is(.brand,.initial)]:rounded-[5px]
                      [.results:not(.grid-view)_&_:is(.brand,.initial)]:size-[22px]
                      [.results[data-view=compact]_&]:gap-[7px] [.results[data-view=compact]_&_strong]:text-[12px]"
                  >
                    <Mark row={source} />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        className="relative z-1 min-w-0 max-w-full text-left hover:text-(--accent) min-h-6"
                        title="Filter by this publisher"
                        aria-label={'Only ' + source.name}
                        onClick={() => apply({ sources: [source.url] })}
                      >
                        <strong>{source.name}</strong>
                      </button>
                      {published && (
                        <>
                          <time
                            className="rss-post-date max-w-full whitespace-normal! wrap-anywhere relative z-1 w-fit cursor-help"
                            dateTime={published}
                            title={publishedAt}
                            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard focus also reveals the publication date.
                            tabIndex={0}
                          >
                            <span className="[.results[data-view=compact]_&]:whitespace-nowrap">
                              {posted}
                            </span>
                            {tab === 'Most Read' && post.opens ? ' · ' + activity(post) : ''}
                            <span className={`sr ${srClasses}`}> · {publishedAt}</span>
                          </time>
                          <span
                            className="rss-date-tip hidden absolute inset-s-[12px] inset-bs-[calc(100%-20px)] z-2 max-w-[calc(100%-24px)]
                              p-[5px_8px] [border:1px_solid_var(--slate-7)] rounded-[6px] [background:var(--slate-1)]
                              text-(--slate-12) text-[12px] pointer-events-none
                              [.rss-post-date:focus-visible:not(:hover)+&]:block"
                            aria-hidden="true"
                          >
                            {publishedAt}
                          </span>
                        </>
                      )}
                      {view !== 'compact' && (post.discussion || post.tag) && (
                        <span className="block text-[12px] text-(--soft)">
                          <PostContext post={post} />
                        </span>
                      )}
                    </div>
                    {!post.kind && <Follow compact url={source.url} name={source.name} />}
                    {active && view !== 'compact' && <ArticleDetails post={post} />}
                  </div>
                  <h2 className="min-w-0 items-center before:shrink-0 max-440:flex [.results[data-view=compact]_&]:flex">
                    <a
                      className="inline min-w-0 items-center max-440:flex [.results[data-view=compact]_&]:flex"
                      title={title}
                      href={
                        post.kind === 'resource'
                          ? url
                          : referralUrl(
                              post.publisherUrl ?? url,
                              'rss',
                              tab === 'Most Read' ? 'most_read' : 'reader'
                            )
                      }
                      target="_blank"
                      rel="noopener"
                      onClick={open}
                      onAuxClick={(e) => {
                        if (e.button === 1) open()
                      }}
                    >
                      <span className="max-440:truncate [.results[data-view=compact]_&]:truncate">
                        {title}
                      </span>
                      <ArrowUpRight className="shrink-0" />
                    </a>
                  </h2>
                  {view !== 'compact' && (summary || post.author) && (
                    <p>
                      {post.author && (
                        <span className="font-medium text-(--slate-12)">
                          By {post.author}
                          {summary ? ' · ' : ''}
                        </span>
                      )}
                      {summary && !post.kind && (
                        <span className="font-medium text-(--mint-11)">Publisher excerpt · </span>
                      )}
                      {summary}
                    </p>
                  )}
                  <div
                    className="details flex min-w-0 items-center justify-between gap-2 text-[12px] text-(--soft)
                      [.grid-view_&]:mt-auto [.grid-view_&]:pt-[13px] [.results:not(.grid-view)_&]:[grid-area:details]
                      [.results[data-view=list]_&]:self-end [.results[data-view=compact]_&]:justify-end"
                  >
                    {view !== 'compact' && (
                      <span className="min-w-0 truncate" title={topicLabel(source)}>
                        {topicLabel(source)}
                      </span>
                    )}
                    <div className="rss-actions flex shrink-0 items-center gap-1 [&_button]:size-[36px] [.results[data-view=compact]_&_button]:size-[32px]">
                      <button
                        type="button"
                        className="bookmark relative z-1 rounded-[7px] hover:text-(--accent) hover:bg-(--slate-3)
                          aria-pressed:text-(--accent) aria-pressed:bg-(--slate-3) [&[aria-pressed=true]_svg]:fill-[currentColor]"
                        aria-label={'Save ' + title}
                        title={marked ? 'Remove from saved' : 'Save post'}
                        aria-pressed={marked}
                        onClick={(event) => {
                          if (marked && isSaved) focusAfterRemoval(event.currentTarget)
                          save(post)
                        }}
                      >
                        <Bookmark />
                      </button>
                      {!post.kind && <QueueButton post={post} />}
                      <Organize item={articleReference(post)} />
                      {active && <Share post={post} compact />}
                      <button
                        type="button"
                        className="rss-toggle relative hover:text-(--accent)"
                        aria-label={action + ' — ' + title}
                        title={action}
                        onClick={(event) => {
                          if (tab === 'Unread' && !seen) focusAfterRemoval(event.currentTarget)
                          mark([url], !seen, true)
                        }}
                      >
                        {seen ? <MailOpen /> : <Mail />}
                      </button>
                    </div>
                    {active && view === 'compact' && <ArticleDetails post={post} />}
                  </div>
                  {copies && <StoryCopies copies={copies} now={now} />}
                </li>
              )
            }}
          </FeedResults>
        )}
        {selectedSources.length === 1 &&
          tab !== 'Saved' &&
          status === 'ready' &&
          !filtered.length && <SourceStatus url={selectedSources[0]} />}
        {!filtered.length && status === 'ready' && (
          <div className={`empty ${emptyClasses}`}>
            <h2>
              {query || selectedTopics.length || selectedSources.length || since
                ? 'No matching posts'
                : tab === 'Most Read'
                  ? 'No article opens in this period'
                  : tab === 'Saved'
                    ? 'No saved posts yet'
                    : tab === 'Unread'
                      ? 'You’re all caught up'
                      : 'No posts yet'}
            </h2>
            {(selectedTopics.length > 0 || selectedSources.length > 0 || since) && (
              <button
                type="button"
                onClick={() => {
                  apply({ topics: [], sources: [], days: '' })
                  document.getElementById('rss-filters')?.focus()
                }}
              >
                Clear filters
              </button>
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  apply({ query: '' })
                  input.current?.focus()
                }}
              >
                Clear article search
              </button>
            )}
            {tab === 'Unread' && (
              <button type="button" onClick={() => apply({ tab: 'All' })}>
                See all matching posts
              </button>
            )}
            {since && (
              <button
                type="button"
                className="text-(--accent) min-h-9"
                onClick={() => apply({ days: '' })}
              >
                Search all dates
              </button>
            )}
            <button type="button" onClick={() => apply(defaults)}>
              Show all posts
            </button>
          </div>
        )}
        {canLoadMore && (
          <button
            type="button"
            className="rss-more [font:inherit] text-[13px] text-inherit rounded-[8px] [border:1px_solid_var(--slate-6)]
              [background:var(--slate-2)] p-[0_12px] min-w-0 h-[40px] cursor-pointer text-ellipsis m-[26px_auto_0] px-[24px]
              [&:hover]:text-(--accent)"
            ref={nextPage}
            onClick={loadMore}
          >
            Load more
          </button>
        )}
        {status === 'loading' && !waitingForFilter && matches > filtered.length && (
          <Skeleton
            className="rss-more-skeleton js-skeleton m-[26px_auto_0] h-[40px] rounded-[8px] [@media(scripting:_none)]:hidden"
            width={118}
          />
        )}
      </div>
    </Shell>
  )
}
