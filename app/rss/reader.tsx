'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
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
import { Mark } from '../mark'
import { pageSize, referralUrl, type NavigationSection } from '../shared'
import { ResultsSkeleton, Skeleton } from '../skeleton'
import type { Post, ReaderFeed } from './posts'
import { useReader } from './state'

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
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
  updated,
  topics,
  sections,
  total,
  rssCount
}: {
  initial: Post[]
  updated: string
  topics: string[]
  sections: NavigationSection[]
  total: number
  rssCount: number
}) {
  const [posts, setPosts] = useState(initial)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(Date.parse(updated))
  const [tab, setTab] = useState('All')
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [source, setSource] = useState('')
  const [oldest, setOldest] = useState(false)
  const [limit, setLimit] = useState(pageSize)
  const input = useRef<HTMLInputElement>(null)
  const { saved, read, mark, save, view, setView } = useReader()
  useEffect(() => {
    useReader.persist?.rehydrate()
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
      document.removeEventListener('keydown', shortcut)
    }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: Retry requests the same feed again.
  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    fetch('/rss/reader.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error()
        return response.json()
      })
      .then(({ sources, posts }: ReaderFeed) => {
        if (controller.signal.aborted) return
        setPosts(
          posts.map(([id, title, url, published, summary]) => ({
            source: sources[id],
            title,
            url,
            published,
            summary
          }))
        )
        setStatus('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [attempt])
  const readSet = useMemo(() => new Set(read), [read])
  const savedSet = useMemo(() => new Set(saved.map((p) => p.url)), [saved])
  const sources = useMemo(
    () =>
      [...new Map([...saved, ...posts].map((p) => [p.source.url, p.source.name]))].sort((a, b) =>
        a[1].localeCompare(b[1], 'en')
      ),
    [posts, saved]
  )
  const active = useMemo(() => new Set(posts.map((p) => p.source.url)).size, [posts])
  const candidates = useMemo(
    () => (tab === 'Saved' ? orderPosts(saved, oldest) : oldest ? orderPosts(posts, true) : posts),
    [tab, posts, saved, oldest]
  )
  const unread = tab === 'Unread' ? readSet : undefined
  const term = query.trim().toLowerCase()
  const searching = !!term
  const waitingForFilter =
    status === 'loading' &&
    tab !== 'Saved' &&
    (tab !== 'All' || searching || topic || source || oldest)
  const labels = useMemo(
    () => searching && candidates.map((p) => (p.title + ' ' + p.source.name).toLowerCase()),
    [candidates, searching]
  )
  const filtered = useMemo(
    () =>
      candidates.filter(
        (p, i) =>
          !unread?.has(p.url) &&
          (!topic || p.source.topic === topic) &&
          (!source || p.source.url === source) &&
          (!labels || labels[i].includes(term))
      ),
    [candidates, unread, topic, source, term, labels]
  )
  function reset() {
    setQuery('')
    setSource('')
    setTopic('')
    setTab('All')
    setLimit(pageSize)
  }
  function search(value: string) {
    setQuery(value)
    setLimit(pageSize)
  }
  return (
    <Shell
      collection={{ base: '/rss' }}
      sections={sections}
      total={total}
      rssCount={rssCount}
      searchForm={
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Search articles"
            ref={input}
            placeholder="Search articles or sources…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                search('')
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
              filtered.length.toLocaleString('en') + ' posts'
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
          {' · Updated '}
          <time dateTime={updated} title={updated}>
            {age(updated, now)}
          </time>
        </p>
        <div className="toolbar">
          <div className="filters">
            {['All', 'Unread', 'Saved'].map((label) => (
              <button
                type="button"
                key={label}
                aria-pressed={tab === label}
                onClick={() => {
                  setTab(label)
                  setLimit(pageSize)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="rss-options">
            <select
              aria-label="Source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value)
                setLimit(pageSize)
              }}
            >
              <option value="">All sources</option>
              {sources.map(([url, name]) => (
                <option value={url} key={url}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Topic"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value)
                setLimit(pageSize)
              }}
            >
              <option value="">All topics</option>
              {topics.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <select
              aria-label="Sort posts"
              value={oldest ? 'old' : 'new'}
              onChange={(e) => {
                setOldest(e.target.value === 'old')
                setLimit(pageSize)
              }}
            >
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
            </select>
          </div>
          <div className="rss-tools">
            <button
              type="button"
              className="rss-mark"
              disabled={status === 'loading' || !filtered.some((p) => !readSet.has(p.url))}
              onClick={() =>
                mark(
                  filtered.map((p) => p.url),
                  true
                )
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
        {status === 'loading' && tab !== 'Saved' && !waitingForFilter && (
          <span className="sr js-skeleton" role="status">
            Loading the full feed…
          </span>
        )}
        {status === 'error' && (
          <div className="empty" role="alert">
            Couldn’t load the full feed.{' '}
            <button type="button" onClick={() => setAttempt(attempt + 1)}>
              Retry
            </button>
          </div>
        )}
        {waitingForFilter ? (
          <ResultsSkeleton feed view={view} />
        ) : (
          <ul className={view === 'grid' ? 'results grid' : 'results'} data-view={view}>
            {filtered.slice(0, limit).map((post) => {
              const { url, title, source, published, summary } = post
              const seen = readSet.has(url)
              const marked = savedSet.has(url)
              const action = seen ? 'Mark as unread' : 'Mark as read'
              return (
                <li className="card" key={url} data-read={seen}>
                  <div className="resource">
                    <Mark row={source} />
                    <div>
                      <strong>{source.name}</strong>
                      {published && (
                        <time dateTime={published} title={published}>
                          {age(published, now)}
                        </time>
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
            })}
          </ul>
        )}
        {!filtered.length && (status !== 'loading' || tab === 'Saved') && (
          <div className="empty">
            <h2>
              {query || topic || source
                ? 'No matching posts'
                : tab === 'Saved'
                  ? 'No saved posts yet'
                  : tab === 'Unread'
                    ? 'You’re all caught up'
                    : 'No posts yet'}
            </h2>
            <button type="button" onClick={reset}>
              Show all posts
            </button>
          </div>
        )}
        {filtered.length > limit && (
          <button type="button" className="rss-more" onClick={() => setLimit(limit + pageSize)}>
            Load more
          </button>
        )}
        {status === 'loading' && !waitingForFilter && tab === 'All' && rssCount > limit && (
          <Skeleton className="rss-more-skeleton js-skeleton" width={118} />
        )}
      </div>
    </Shell>
  )
}
