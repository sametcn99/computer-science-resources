'use client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownUp,
  Mail,
  MailOpen,
  Bookmark,
  ChevronRight,
  FolderOpen,
  HardDrive,
  LibraryBig,
  Newspaper,
  Pin,
  Rss,
  Search,
  Settings2,
  Trash2,
  X
} from 'lucide-react'
import { usePreferences } from '../store'
import { useReader } from '../rss/state'
import { filterParams } from '../rss/filters'
import type { Post } from '../../../shared/rss/posts'
import { Mark } from '../mark'
import { notify } from '../notice'
import { useNews, feedNote, Snooze } from './subscriptions'
import { change, useProfile } from './state'
import { Follow } from './follow'
import { Controls } from './content-controls'
import { featureBanner } from '../feature-banner'
import { SpotlightWave } from '../spotlight-wave'
import { Studio } from './studio'
import type { Writer, Material } from './model'
import { Personal, personal, PersonalLinks } from './personal'
import { Organize, reference, articleReference } from './organize'
import type { Reference } from './local'
import { enabled } from '../discovery/features'
import { QueueButton, ReadingQueue } from './queue'
import { Portable } from './portable'
import { Preferences } from './settings'
import Collections from './collections'
import { Panel } from './panel'
import { balance } from './model'
import './profile.css'

const tabs = (
  ['overview', 'resources', 'posts', 'queue', 'following', 'collections'] as const
).filter((t) => t !== 'queue' || enabled('queue'))
const titles = {
  ...personal,
  overview: 'Overview',
  resources: 'Favorites',
  posts: 'Saved posts',
  queue: 'Queue',
  following: 'Following',
  collections: 'Collections',
  settings: 'Settings',
  transfer: 'Import & export'
}
const host = (s: string) => new URL(s).hostname.replace(/^www\./, '')
const date = (s: string | number) =>
  new Date(s).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })
function useList<T>(url: string, enabled: boolean) {
  const [rows, setRows] = useState<T[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled || rows) return
    const c = new AbortController()
    setFailed(false)
    fetch(url, { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then(setRows)
      .catch(() => {
        if (!c.signal.aborted) setFailed(true)
      })
    return () => c.abort()
  }, [url, enabled, rows])
  return { rows, failed }
}

function Empty({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <div className="empty-state">
      <p>{text}</p>
      <a className="pick" href={href}>
        {label}
        <ArrowRight />
      </a>
    </div>
  )
}
function Line({
  name,
  url,
  href,
  detail,
  excerpt,
  children,
  external = false,
  open
}: {
  name: string
  url: string
  href: string
  detail: string
  excerpt?: string
  children: ReactNode
  external?: boolean
  open?: () => void
}) {
  return (
    <div className="item flex-wrap">
      <a
        className="item-link @max-[520px]:basis-full! @max-[520px]:flex-none! @max-[520px]:w-full"
        onClick={open}
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}
      >
        <Mark local row={{ name, url }} />
        <span>
          <b>{name}</b>
          <small>{detail}</small>
        </span>
        {external && <ArrowUpRight />}
      </a>
      <div className="flex gap-1 items-center ml-auto flex-wrap">{children}</div>
      {excerpt !== undefined && (
        <p className="w-full text-[13px] text-(--soft) leading-relaxed wrap-anywhere">
          {excerpt || 'No excerpt available. Open the original to read the post.'}
        </p>
      )}
    </div>
  )
}

export default function Profile() {
  const library = usePreferences()
  const reader = useReader()
  const { prefs, ready } = useProfile()
  const [hash, setHash] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(24)
  const [browse, setBrowse] = useState(false)
  const askForCatalog = useCallback(() => setBrowse(true), [])
  const [recent, setRecent] = useState(false)
  const [unread, onlyUnread] = useState(false)
  const [source, filterBySource] = useState('')
  const [days, setDays] = useState('')
  const [sort, setSort] = useState('follow')
  const [now, tick] = useState(() => Date.now())
  const [weekly, setWeekly] = useState(false)
  useEffect(() => {
    function navigate() {
      const hash = location.hash.slice(1)
      setHash(hash)
      setQuery('')
      setLimit(24)
      setRecent(false)
      onlyUnread(false)
      filterBySource('')
      setDays('')
      window.scrollTo(0, 0)
    }
    const timer = window.setInterval(() => tick(Date.now()), 60000)
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => {
      clearInterval(timer)
      window.removeEventListener('hashchange', navigate)
    }
  }, [])
  const params = new URLSearchParams(hash)
  const shared = [...params.entries()].filter(([key]) => key === 'item' || key === 'post')
  const active = shared.length
    ? 'collections'
    : Object.hasOwn(titles, hash)
      ? (hash as keyof typeof titles)
      : 'overview'
  const overview = active === 'overview'
  const directory = useList<Writer>(
    '/profile/index.json',
    active === 'transfer' || ((active === 'following' || overview) && !!prefs.follows.length)
  )
  const catalog = useList<Material>(
    '/profile/library.json',
    active === 'collections' && (params.has('item') || browse)
  )
  const news = useNews(active === 'following' && recent)
  const writers = useMemo(() => new Map(directory.rows?.map((w) => [w.url, w])), [directory.rows])
  const entries = useMemo(() => {
    const map = new Map<string, Reference>()
    for (const { at, ...item } of prefs.recent) map.set(item.url, item)
    for (const { at, description, ...item } of prefs.custom) map.set(item.url, item)
    for (const p of reader.saved) map.set(p.url, articleReference(p))
    for (const { row } of Object.values(library.snapshots)) map.set(row.url, reference(row))
    for (const row of prefs.compared) map.set(row.url, row)
    for (const row of Object.values(prefs.items)) map.set(row.url, row)
    for (const row of catalog.rows ?? [])
      if (!map.has(row.url) || map.get(row.url)?.kind === 'resource')
        map.set(row.url, { ...row, kind: 'resource' })
    return map
  }, [
    catalog.rows,
    prefs.items,
    prefs.custom,
    prefs.compared,
    prefs.recent,
    library.snapshots,
    reader.saved
  ])
  const counts = {
    overview: 0,
    resources: library.saved.length,
    posts: reader.saved.length,
    queue: prefs.queue.length,
    following: prefs.follows.length + prefs.bylines.length,
    collections: prefs.collections.length
  }
  const term = query.trim().toLowerCase()
  const matches = (...values: string[]) => !term || values.join(' ').toLowerCase().includes(term)
  const max = overview ? 3 : limit
  const resources = [...library.saved]
    .reverse()
    .filter((url) => matches(url, library.snapshots[url]?.row.name ?? entries.get(url)?.name ?? ''))
  const read = new Set(reader.read)
  const savedSources = new Map(reader.saved.map((p) => [p.source.url, p.source.name]))
  const posts = reader.saved.filter(
    (p) =>
      matches(p.title, p.source.name, p.url) &&
      (overview ||
        ((!unread || !read.has(p.url)) &&
          (!source || !savedSources.has(source) || source === p.source.url) &&
          (!days || (!!p.published && Date.parse(p.published) >= now - Number(days) * 86400000))))
  )
  const follows = [...prefs.follows]
    .reverse()
    .filter((url) => matches(url, writers.get(url)?.name ?? ''))
  if (sort === 'newest')
    follows.sort((a, b) =>
      (writers.get(b)?.latest ?? '').localeCompare(writers.get(a)?.latest ?? '')
    )
  if (sort === 'name')
    follows.sort((a, b) => (writers.get(a)?.name ?? a).localeCompare(writers.get(b)?.name ?? b))
  const authors = prefs.bylines.filter((name) => matches(name))
  const saved = new Set(reader.saved.map((p) => p.url))
  const selected = new Set(prefs.follows)
  const seen = new Set<string>()
  const stories = (recent ? (news.rows ?? []) : []).filter((r) => {
    const author = r.author + ' · ' + r.source.url
    if (!selected.has(r.source.url) && !(r.author && prefs.bylines.includes(author))) return false
    if (
      (unread && read.has(r.url)) ||
      prefs.snoozed[r.source.url] > now ||
      prefs.muted.includes(r.source.url) ||
      prefs.quietBylines.includes(author) ||
      prefs.domains.includes(r.domain) ||
      prefs.hidden.includes(r.url) ||
      prefs.words.some((w) => r.title.toLowerCase().includes(w))
    )
      return false
    if (weekly && (!r.published || Date.parse(r.published) < now - 604800000)) return false
    if (prefs.language && r.language !== 'Unknown' && prefs.language !== r.language) return false
    if (!matches(r.title, r.source.name, r.author ?? '', r.tags.join(' '))) return false
    if (prefs.duplicates && r.key && seen.has(r.key)) return false
    seen.add(r.key)
    return true
  })
  const ranked = weekly
    ? balance(
        stories.sort(
          (a, b) =>
            Number(b.tags.some((t) => prefs.interests.includes(t))) -
            Number(a.tags.some((t) => prefs.interests.includes(t)))
        )
      )
    : stories
  function search(placeholder: string) {
    return (
      <div className="find">
        <Search />
        <input
          type="search"
          placeholder={placeholder}
          aria-label={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(24)
          }}
        />
      </div>
    )
  }
  function more(n: number) {
    if (!n && term)
      return (
        <p role="status" className="hint">
          No matches for “{query}”.
        </p>
      )
    return (
      !overview &&
      n > limit && (
        <button type="button" className="pick" onClick={() => setLimit(limit + 24)}>
          Show more ({n - limit})
        </button>
      )
    )
  }
  function readingTools(list: Post[], partial = false) {
    const remaining = list.filter((p) => !read.has(p.url))
    return (
      <div className="tools my-3">
        <button
          type="button"
          aria-pressed={unread}
          onClick={() => {
            onlyUnread(!unread)
            setLimit(24)
          }}
        >
          <Mail />
          Unread only
        </button>
        <button
          type="button"
          disabled={!remaining.length}
          onClick={() =>
            reader.mark(
              remaining.map((p) => p.url),
              true,
              true
            )
          }
        >
          <MailOpen />
          {partial ? 'Mark loaded as read' : 'Mark all as read'} ({remaining.length})
        </button>
        {active === 'posts' && (
          <>
            <select
              className="max-w-full min-w-0"
              value={savedSources.has(source) ? source : ''}
              aria-label="Saved publisher"
              onChange={(e) => {
                filterBySource(e.target.value)
                setLimit(24)
              }}
            >
              <option value="">All publishers</option>
              {[...savedSources]
                .sort((a, b) => a[1].localeCompare(b[1]))
                .map(([url, name]) => (
                  <option key={url} value={url}>
                    {name}
                  </option>
                ))}
            </select>
            <select
              aria-label="Published within"
              value={days}
              onChange={(e) => {
                setDays(e.target.value)
                setLimit(24)
              }}
            >
              <option value="">Any date</option>
              <option value="1">Last 24 hours</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </>
        )}
      </div>
    )
  }
  function article(p: Post) {
    const details = p.articleId && (p.expiresAt ?? 0) > Date.now()
    return (
      <Line
        key={p.url}
        url={p.source.url}
        name={p.title}
        href={details ? '/rss/post/' + p.articleId : (p.publisherUrl ?? p.url)}
        external={!details}
        excerpt={overview ? undefined : p.webOnly ? '' : p.summary}
        open={() => reader.mark([p.url], true)}
        detail={[
          p.source.name,
          p.published && date(p.published),
          read.has(p.url) ? 'Read' : 'Unread'
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <button
          type="button"
          className="mini"
          aria-label={(saved.has(p.url) ? 'Remove ' : 'Save ') + p.title}
          title={saved.has(p.url) ? 'Remove from saved posts' : 'Save post'}
          aria-pressed={saved.has(p.url)}
          onClick={() => reader.save(p, false)}
        >
          <Bookmark />
        </button>
        {!overview && (
          <button
            className="mini"
            type="button"
            title={read.has(p.url) ? 'Mark as unread' : 'Mark as read'}
            aria-label={(read.has(p.url) ? 'Mark as unread ' : 'Mark as read ') + p.title}
            onClick={() => reader.mark([p.url], !read.has(p.url), true)}
          >
            {read.has(p.url) ? <MailOpen /> : <Mail />}
          </button>
        )}
        {!p.kind && <QueueButton post={p} />}
        <Organize item={articleReference(p)} />
        {recent && active === 'following' && <Controls post={p} />}
      </Line>
    )
  }
  const favorites = (
    <Panel
      title="Favorite resources"
      icon={LibraryBig}
      href={overview && counts.resources ? '#resources' : undefined}
    >
      {!overview && (
        <div className="flex flex-wrap gap-3 mb-4 text-[13px] text-(--accent) [&_a]:min-h-8 [&_a:hover]:underline">
          <a href="#links">Personal links</a>
          <a href="#notes">Notes</a>
          <a href="#recent">Recently viewed</a>
          <a href="#compare">Compare ({prefs.compared.length})</a>
        </div>
      )}
      {!overview && !!counts.resources && search('Search favorites')}
      {!counts.resources ? (
        <Empty
          text="Bookmark a course, lab or blog to keep it here."
          href="/resources"
          label="Browse resources"
        />
      ) : (
        resources.slice(0, max).map((url) => {
          const row = library.snapshots[url]?.row
          const item = row ?? entries.get(url)
          const slug = row?.canonicalSlug ?? item?.slug
          return (
            <Line
              key={url}
              url={url}
              name={item?.name ?? url}
              href={slug ? '/resource/' + slug : url}
              external={!slug}
              detail={[item?.topic, item?.price].filter(Boolean).join(' · ') || host(url)}
            >
              <button
                type="button"
                className="mini"
                title="Remove from favorites"
                aria-label={'Remove ' + (item?.name ?? url)}
                aria-pressed
                onClick={() => {
                  if (row) library.toggle(row)
                  else {
                    usePreferences.setState({ saved: library.saved.filter((u) => u !== url) })
                    notify('Removed from favorites', () =>
                      usePreferences.setState((s) => ({ saved: [...new Set([...s.saved, url])] }))
                    )
                  }
                }}
              >
                <Bookmark />
              </button>
              <Organize item={entries.get(url) ?? { name: url, url, kind: 'resource' }} />
            </Line>
          )
        })
      )}
      {catalog.failed && (
        <p className="hint">Catalog unavailable. Original links are still available.</p>
      )}
      {more(resources.length)}
    </Panel>
  )
  const savedPosts = (
    <Panel
      title="Saved posts"
      icon={Bookmark}
      tone="lilac"
      href={overview && counts.posts ? '#posts' : undefined}
    >
      {!overview && !!counts.posts && search('Search saved posts')}
      {!overview && !!counts.posts && readingTools(posts)}
      {!overview && !!counts.posts && !posts.length && !term && (
        <p className="hint">No saved posts match these filters.</p>
      )}
      {!counts.posts ? (
        <Empty
          text="Save articles from the RSS feed to read later."
          href="/rss"
          label="Browse posts"
        />
      ) : (
        posts.slice(0, max).map(article)
      )}
      {more(posts.length)}
    </Panel>
  )
  const publishers = (
    <Panel
      title={prefs.bylines.length ? 'Publishers and authors' : 'Followed publishers'}
      icon={Rss}
      tone="peach"
      href={overview && counts.following ? '#following' : undefined}
    >
      {!overview && (
        <div className="tools">
          <button
            type="button"
            aria-pressed={!recent}
            onClick={() => {
              setRecent(false)
              setQuery('')
            }}
          >
            Publishers
          </button>
          {!recent && (
            <select
              aria-label="Sort followed publishers"
              className="min-w-0 max-w-full"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="follow">Recently followed</option>
              <option value="newest">Latest publication</option>
              <option value="name">Name A–Z</option>
            </select>
          )}
          <button
            type="button"
            aria-pressed={recent && !weekly}
            onClick={() => {
              setRecent(true)
              setWeekly(false)
              setQuery('')
            }}
          >
            Latest posts
          </button>
          <button
            type="button"
            aria-pressed={recent && weekly}
            onClick={() => {
              setRecent(true)
              setWeekly(true)
              setQuery('')
            }}
          >
            This week
          </button>
        </div>
      )}
      {!overview &&
        !!(counts.following || prefs.bylines.length) &&
        search(recent ? 'Search followed posts' : 'Search publishers')}
      {directory.failed && (
        <p className="hint">Publisher details unavailable. Showing saved addresses.</p>
      )}
      {recent && !overview ? (
        news.failed ? (
          <div role="alert">
            Could not load posts.{' '}
            <button className="pick" type="button" onClick={news.load}>
              Retry
            </button>
          </div>
        ) : !news.rows ? (
          <p role="status">Loading posts…</p>
        ) : (
          <>
            {readingTools(ranked, news.more)}
            {news.updated && (
              <p className="hint">
                Feed updated {new Date(news.updated).toLocaleString()}
                {news.more ? ' · Showing a recent window' : ''}
              </p>
            )}
            {ranked.length > 0 && (
              <p className="hint">
                {ranked.length} {ranked.length === 1 ? 'post' : 'posts'} ·{' '}
                {ranked.filter((p) => !read.has(p.url)).length} unread
              </p>
            )}
            {ranked.slice(0, max).map(article)}
            {!ranked.length && !term && (
              <p className="hint">
                {news.busy
                  ? 'Checking earlier posts… Review your '
                  : news.more
                    ? 'No matches in this window. Check earlier posts or review your '
                    : 'No matching posts. Check your follows and '}
                <a href="#settings">reading settings</a>.
              </p>
            )}
            {more(ranked.length)}
            {news.more && ranked.length <= max && (
              <button type="button" className="pick" onClick={news.load} disabled={news.busy}>
                {news.busy ? 'Loading…' : 'Load earlier posts'}
              </button>
            )}
          </>
        )
      ) : (
        <>
          {authors.slice(0, max).map((author) => (
            <div key={author} className="shortcut py-2">
              <div className="flex-1 min-w-0">
                <b>{author.split(' · ')[0]}</b>
                <small className="block text-(--soft)">
                  Author · {author.slice(author.lastIndexOf(' · ') + 3)}
                </small>
              </div>
              <button
                className="pick"
                type="button"
                aria-label={'Unfollow ' + author}
                onClick={() =>
                  change({ ...prefs, bylines: prefs.bylines.filter((a) => a !== author) })
                }
              >
                Unfollow
              </button>
            </div>
          ))}
          {!counts.following ? (
            <Empty
              text="Follow publishers on resource cards or in the RSS feed."
              href="/resources/articles-research/personal-blogs"
              label="Find publishers"
            />
          ) : (
            follows.slice(0, max).map((url) => {
              const w = writers.get(url)
              return (
                <Line
                  key={url}
                  url={url}
                  name={w?.name ?? host(url)}
                  href={'/rss?' + new URLSearchParams({ source: url })}
                  detail={
                    host(url) +
                    (overview ? '' : ' · ' + feedNote(w)) +
                    (prefs.snoozed[url] > now
                      ? ' · Snoozed until ' + date(prefs.snoozed[url])
                      : prefs.muted.includes(url)
                        ? ' · Muted'
                        : '')
                  }
                >
                  {!overview && <Snooze url={url} name={w?.name ?? host(url)} />}
                  <Follow url={url} name={w?.name ?? host(url)} />
                </Line>
              )
            })
          )}
          {more(Math.max(authors.length, follows.length))}
        </>
      )}
    </Panel>
  )
  const shortcuts = (
    <Panel title="Quick access" icon={Pin} tone="blue">
      {library.pins.map((pin) => (
        <div key={pin.href} className="shortcut">
          <a href={pin.href}>
            <Pin />
            {pin.label}
          </a>
          <button
            type="button"
            className="mini"
            aria-label={'Unpin ' + pin.label}
            onClick={() =>
              usePreferences.setState({ pins: library.pins.filter((p) => p.href !== pin.href) })
            }
          >
            <X />
          </button>
        </div>
      ))}
      {reader.savedViews.map((v) => (
        <div key={v.id} className="shortcut">
          <a href={'/rss?' + filterParams(v.filters)}>
            <Newspaper />
            {v.name}
          </a>
          <button
            type="button"
            className="mini"
            aria-label={'Delete view ' + v.name}
            onClick={() => reader.removeView(v.id)}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {!library.pins.length && !reader.savedViews.length && (
        <p className="hint">Pinned searches and saved RSS views appear here.</p>
      )}
      <PersonalLinks />
      <a className="shortcut" href="#collections">
        <FolderOpen />
        Collections <span>{prefs.collections.length}</span>
        <ChevronRight />
      </a>
      <a className="shortcut" href="/rss?view=unread">
        <Newspaper />
        Unread feed
        <span />
        <ChevronRight />
      </a>
    </Panel>
  )
  return (
    <div className="my-profile">
      <div className={`profile-banner ${featureBanner}`}>
        <SpotlightWave />
        <Studio />
        <div className="flex flex-1 flex-col justify-between">
          <div className="local-badge">
            <HardDrive />
            This browser only
          </div>
          <h1>My profile</h1>
          <div className="profile-actions">
            <a href="#settings" aria-current={active === 'settings' ? 'page' : undefined}>
              <Settings2 />
              Settings
            </a>
            <a href="#transfer" aria-current={active === 'transfer' ? 'page' : undefined}>
              <ArrowDownUp />
              Import &amp; export
            </a>
          </div>
        </div>
      </div>
      <nav className="profile-nav" aria-label="Profile sections">
        {tabs.map((t) => (
          <a key={t} href={'#' + t} aria-current={active === t ? 'page' : undefined}>
            {titles[t]}
            {t !== 'overview' && <span>{counts[t]}</span>}
          </a>
        ))}
      </nav>
      {!ready ? (
        <p role="status">Opening local profile…</p>
      ) : overview ? (
        <div className="overview">
          {favorites}
          {savedPosts}
          {publishers}
          {shortcuts}
        </div>
      ) : active === 'resources' ? (
        favorites
      ) : active === 'posts' ? (
        savedPosts
      ) : active === 'queue' ? (
        <ReadingQueue />
      ) : active === 'following' ? (
        publishers
      ) : active === 'collections' ? (
        <Collections
          prefs={prefs}
          browse={askForCatalog}
          shared={shared}
          rows={catalog.rows}
          failed={catalog.failed}
          entries={entries}
        />
      ) : active === 'compare' ||
        active === 'activity' ||
        active === 'notes' ||
        active === 'links' ||
        active === 'recent' ? (
        <Personal key={hash} section={active} entries={entries} />
      ) : active === 'settings' ? (
        <Preferences />
      ) : (
        <Portable writers={directory.rows ?? []} prefs={prefs} />
      )}
    </div>
  )
}
