'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as Toggle from '@radix-ui/react-toggle-group'
import {
  AlignJustify,
  ArrowUpRight,
  Bookmark,
  CheckCheck,
  LayoutGrid,
  List,
  Mail,
  MailOpen,
  Rss,
  Search,
  X
} from 'lucide-react'
import { Shell } from '../library'
import { AgentCard } from '../agent-card'
import { BrowsingSwitches } from '../browsing-switches'
import { FeedResults } from './feed-results'
import { Mark } from '../mark'
import { pageSize, referralUrl, type NavigationSection } from '../shared'
import { ResultsSkeleton, Skeleton } from '../skeleton'
import type { Post } from '../../../shared/rss/posts'
import { useFeed } from './use-feed'
import { maxQuery, normalize } from '../../../shared/search'
import { usePreferences } from '../store'
import { groupedLength } from '../../../shared/source-runs'
import { useReader } from './state'
import { ActiveFilters, FeedControls } from './filter-controls'
import { defaults, filterParams, maxFilterLength, readFilters, tabs, type Filters } from './filters'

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

export default function Reader({
  initial,
  updated: initialUpdated,
  version,
  topics,
  sections,
  total,
  rssCount
}: {
  initial: Post[]
  updated: string
  version: string
  topics: string[]
  sections: NavigationSection[]
  total: number
  rssCount: number
}) {
  const [now, setNow] = useState(Date.parse(initialUpdated) || 0)
  const [filters, setFilters] = useState(defaults)
  const { tab, query, topics: selectedTopics, sources: selectedSources, oldest } = filters
  const stackPreference = usePreferences((state) => state.stacked)
  const [mounted, setMounted] = useState(false)
  const stacked = mounted && stackPreference
  const [limit, setLimit] = useState(pageSize)
  const input = useRef<HTMLInputElement>(null)
  const nextPage = useRef<HTMLButtonElement>(null)
  const { saved, read, mark, save, view, setView, infinite, setInfinite } = useReader()
  const resetLimit = useCallback(() => setLimit(pageSize), [])
  useEffect(() => {
    setMounted(true)
    useReader.persist?.rehydrate()
    function restoreFilters() {
      const parsed = readFilters(new URLSearchParams(location.search))
      while (filterParams(parsed).toString().length > maxFilterLength) {
        if (parsed.sources.length) parsed.sources.pop()
        else parsed.topics.pop()
      }
      setFilters(parsed)
      setLimit(pageSize)
    }
    restoreFilters()
    window.addEventListener('popstate', restoreFilters)
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 60000)
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('[role=dialog]')
      ) {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => {
      clearInterval(timer)
      window.removeEventListener('popstate', restoreFilters)
      document.removeEventListener('keydown', shortcut)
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
    infinite ? resetLimit : undefined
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
  const active = feed.facets?.sources.length ?? 0
  const local = useMemo(() => {
    if (!isSaved) return []
    const words = normalize(query).split(' ')
    return orderPosts(
      saved.filter((p) => {
        if (selectedTopics.length && !selectedTopics.includes(p.source.topic)) return false
        if (selectedSources.length && !selectedSources.includes(p.source.url)) return false
        if (since && (!p.published || p.published < since)) return false
        const text = normalize([p.title, p.summary, p.source.name, p.source.topic].join(' '))
        return words.every((word) => text.includes(word))
      }),
      oldest
    )
  }, [saved, isSaved, selectedTopics, selectedSources, since, query, oldest])
  const filtered = isSaved ? local : (feed.page?.rows ?? [])
  const visiblePosts = useMemo(() => {
    if (!isSaved) return filtered
    const end = stacked ? groupedLength(filtered, limit, (post) => post.source.url) : limit
    return filtered.slice(0, end)
  }, [filtered, limit, isSaved, stacked])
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
    if (!infinite || !canLoadMore || !button || typeof IntersectionObserver === 'undefined') return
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
  }, [infinite, canLoadMore, loadMore])
  function apply(patch: Partial<Filters>, replace = false) {
    const next = { ...filters, ...patch }
    const params = filterParams(next)
    if (params.toString().length > maxFilterLength) return
    const url = new URL(location.href)
    url.search = params.toString()
    if (url.href !== location.href) {
      if (replace) history.replaceState(null, '', url)
      else history.pushState(null, '', url)
    }
    setFilters(next)
    setLimit(pageSize)
  }
  const controls = { filters, topics, sources, apply }
  return (
    <Shell
      collection={{ base: '/rss' }}
      sections={sections}
      total={total}
      rssCount={feed.latest.count}
      searchForm={
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Search articles"
            ref={input}
            placeholder="Search articles or sources…"
            maxLength={maxQuery}
            value={query}
            onChange={(e) => apply({ query: e.target.value }, true)}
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
      <div className="rss">
        <div className="heading">
          <Rss />
          <h1>RSS Feed</h1>
          <span className="count" aria-live="polite">
            {status === 'loading' && tab !== 'Saved' ? (
              <>
                <Skeleton className="js-skeleton" width={54} />
                <noscript>{rssCount.toLocaleString('en')} posts</noscript>
              </>
            ) : (
              matches.toLocaleString('en') + ' posts'
            )}
          </span>
        </div>
        <p className="collection-intro">
          Articles &amp; Research
          {status === 'ready' ? (
            <> · {active} sources</>
          ) : status === 'loading' ? (
            <span className="js-skeleton">
              {' '}
              · <Skeleton className="rss-source-skeleton" width={72} />
            </span>
          ) : null}
          {updated ? (
            <>
              {' '}
              · Updated{' '}
              <time dateTime={updated} title={updated}>
                {age(updated, now)}
              </time>
            </>
          ) : (
            ' · Waiting for the first feed update'
          )}
        </p>
        <div className="toolbar">
          <div className="filters">
            {tabs.map((label) => (
              <button
                type="button"
                key={label}
                aria-pressed={tab === label}
                onClick={() => apply({ tab: label })}
              >
                {label}
              </button>
            ))}
          </div>
          <FeedControls {...controls} />
          <BrowsingSwitches infinite={infinite} setInfinite={setInfinite} />
          <AgentCard area="rss" />
          <div className="rss-tools">
            <button
              type="button"
              className="rss-mark"
              disabled={
                status !== 'ready' ||
                feed.marking ||
                !matches ||
                (matches === filtered.length && filtered.every((p) => readSet.has(p.url)))
              }
              onClick={() =>
                isSaved || matches === filtered.length
                  ? mark(
                      filtered.map((p) => p.url),
                      true
                    )
                  : void feed.markAll(mark)
              }
            >
              <CheckCheck />
              Mark all as read
            </button>
            <Toggle.Root
              className="views"
              type="single"
              aria-label="Display"
              value={view}
              onValueChange={(value) => {
                if (value === 'grid' || value === 'list' || value === 'compact') setView(value)
              }}
            >
              <Toggle.Item value="grid" aria-label="Grid view" title="Grid view">
                <LayoutGrid aria-hidden="true" />
              </Toggle.Item>
              <Toggle.Item value="list" aria-label="List view" title="List view">
                <List aria-hidden="true" />
              </Toggle.Item>
              <Toggle.Item value="compact" aria-label="Compact view" title="Compact view">
                <AlignJustify aria-hidden="true" />
              </Toggle.Item>
            </Toggle.Root>
          </div>
        </div>
        <ActiveFilters {...controls} />
        {status === 'loading' && tab !== 'Saved' && !waitingForFilter && (
          <span className="sr js-skeleton" role="status">
            Loading articles…
          </span>
        )}
        {status === 'error' && (
          <div className="empty" role="alert">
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
            sponsor={tab === 'All'}
            view={view}
          >
            {(post) => {
              const { url, title, source, published, summary } = post
              const posted = published ? age(published, now) : ''
              const publishedAt = published ? fullDate.format(new Date(published)) + ' UTC' : ''
              const seen = readSet.has(url)
              const marked = savedSet.has(url)
              const action = seen ? 'Mark as unread' : 'Mark as read'
              return (
                <li className="card" key={url} data-read={seen} data-post-url={url}>
                  <div className="resource">
                    <Mark row={source} />
                    <div>
                      <strong>{source.name}</strong>
                      {published && (
                        <>
                          <time
                            className="rss-post-date"
                            dateTime={published}
                            title={publishedAt}
                            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard focus also reveals the publication date.
                            tabIndex={0}
                          >
                            {posted}
                            <span className="sr"> · {publishedAt}</span>
                          </time>
                          <span className="rss-date-tip" aria-hidden="true">
                            {publishedAt}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <h2>
                    <a
                      href={referralUrl(url)}
                      target="_blank"
                      rel="noopener"
                      onClick={() => mark([url], true)}
                      onAuxClick={(e) => {
                        if (e.button === 1) mark([url], true)
                      }}
                    >
                      {title}
                      <ArrowUpRight />
                    </a>
                  </h2>
                  {summary && view !== 'compact' && <p>{summary}</p>}
                  <div className="details">
                    {view !== 'compact' && <span>{source.topic}</span>}
                    <div className="rss-actions">
                      <button
                        type="button"
                        className="bookmark"
                        aria-label={'Save ' + title}
                        title={marked ? 'Remove from saved' : 'Save post'}
                        aria-pressed={marked}
                        onClick={() => save(post)}
                      >
                        <Bookmark />
                      </button>
                      <button
                        type="button"
                        className="rss-toggle"
                        aria-label={action + ' — ' + title}
                        title={action}
                        onClick={() => mark([url], !seen)}
                      >
                        {seen ? <MailOpen /> : <Mail />}
                      </button>
                    </div>
                  </div>
                </li>
              )
            }}
          </FeedResults>
        )}
        {!filtered.length && status === 'ready' && (
          <div className="empty">
            <h2>
              {query || selectedTopics.length || selectedSources.length || since
                ? 'No matching posts'
                : tab === 'Saved'
                  ? 'No saved posts yet'
                  : tab === 'Unread'
                    ? 'You’re all caught up'
                    : 'No posts yet'}
            </h2>
            <button type="button" onClick={() => apply(defaults)}>
              Show all posts
            </button>
          </div>
        )}
        {canLoadMore && (
          <button type="button" className="rss-more" ref={nextPage} onClick={loadMore}>
            Load more
          </button>
        )}
        {status === 'loading' && !waitingForFilter && matches > filtered.length && (
          <Skeleton className="rss-more-skeleton js-skeleton" width={118} />
        )}
      </div>
    </Shell>
  )
}
