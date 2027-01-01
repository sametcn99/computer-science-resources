import { ArrowUpRight, BookMarked, Bookmark, Folder, Library, NotebookPen, Rss } from 'lucide-react'
import { useEffect, useMemo, useState, useEffectEvent } from 'react'
import { articlesOnly, type DiscoveryQuery } from '../../../shared/discovery'
import type { Post } from '../../../shared/rss/posts'
import type { Entry } from '../../../shared/resources'
import { useReader } from '../rss/state'
import { usePreferences } from '../store'
import { useProfile } from '../profile/state'
import { QueueButton, openReadingItem } from '../profile/queue'
import { report } from '../rss/events'
import { initial } from '../profile/local'
import { countAction, publicStart, autoReadOnOpen } from './device'
import type { PublicPage } from './search'
import {
  type Hit,
  localResults,
  visibility,
  postKey,
  resourceKey,
  articleHit,
  resourceHit,
  searchSummary
} from './library'

export type Scope = 'All' | 'Resources' | 'Articles' | 'Library'
type Page<T> = PublicPage<T> & { restarted?: boolean }
type Provider = 'articles' | 'resources'
const batch = 5

// Request fixed public windows, never send a user's list of saved or read IDs.
// A reset stays inside the affected provider. The other group keeps its cursor.
function usePublic<T extends Post | Entry>(
  scope: Provider,
  plan: DiscoveryQuery,
  active: boolean,
  eligible?: (item: T) => boolean
) {
  const personal = !!eligible
  const matches = useEffectEvent((row: T) => eligible?.(row) ?? true)
  const [page, setPage] = useState<Page<T>>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(active)
  const [request, more] = useState({ cursor: 0, version: '', attempt: 0 })
  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const { signal } = controller
    async function load(
      cursor: number,
      version: string,
      reset = false,
      remaining = 2,
      staged: T[] = []
    ): Promise<void> {
      const params = new URLSearchParams({
        scope,
        q: plan.publicQuery,
        size: personal ? '72' : String(batch)
      })
      if (cursor) params.set('cursor', String(cursor))
      if (version) params.set('version', version)
      const response = await fetch('/discovery/search.json?' + params, {
        signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      })
      if (signal.aborted) return
      if (response.status === 409 && !reset) return load(0, '', true)
      if (!response.ok) throw Error()
      const data: PublicPage<T> = await response.json()
      if (signal.aborted) return
      staged.push(...data.rows)
      // Like Following, check up to two additional public slices when the first
      // batch has too few local matches. Further scanning is always explicit.
      if (personal && data.next !== null && remaining > 0 && staged.filter(matches).length < batch)
        return load(data.next, data.version, reset, remaining - 1, staged)
      setPage((previous) => ({
        ...data,
        rows: !reset && request.cursor ? [...(previous?.rows ?? []), ...staged] : staged,
        restarted: reset
      }))
    }
    setLoading(true)
    setError(false)
    load(request.cursor, request.version)
      .catch(() => {
        if (!signal.aborted) setError(true)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [scope, active, request, plan.publicQuery, personal])
  return {
    page,
    error,
    loading,
    more: () =>
      more((s) => ({
        cursor: page?.next ?? 0,
        version: page?.version ?? '',
        attempt: s.attempt + 1
      }))
  }
}

function Result({ hit, close, online }: { hit: Hit; close: () => void; online: boolean }) {
  const { post, queued } = hit
  const masked = publicStart()
  const Icon =
    post || queued
      ? Rss
      : hit.note
        ? NotebookPen
        : hit.id.startsWith('c:')
          ? Folder
          : hit.saved
            ? BookMarked
            : Library
  const external = !hit.href.startsWith('/')
  function open() {
    if (online) countAction('discovery_result_open')
    if (queued) openReadingItem(queued)
    if (post) {
      if (autoReadOnOpen()) useReader.getState().mark([post.url], true)
      report(post, 'reader')
    }
    if (!external) close()
  }
  return (
    <li className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-(--slate-3) focus-within:bg-(--slate-3)">
      <a
        data-choice=""
        href={hit.href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}
        className="min-w-0 flex-1 gap-3 rounded-lg py-2"
        onClick={open}
        onAuxClick={(e) => {
          if (e.button === 1) open()
        }}
      >
        <Icon aria-hidden="true" className="text-(--mint-11)" />
        <span className="grid gap-1 min-w-0 flex-1 wrap-anywhere">
          <strong className="text-sm font-semibold">{hit.name}</strong>
          {hit.note && <span className="line-clamp-3 text-sm whitespace-pre-wrap">{hit.note}</span>}
          <span className="text-xs text-(--soft)">
            {hit.context}
            {hit.saved ? ' · Saved' : ''}
          </span>
        </span>
        {external && <ArrowUpRight className="size-4! text-(--soft)" aria-hidden="true" />}
      </a>
      {queued && <QueueButton post={{ ...queued, source: { name: queued.publisher } }} />}
      {!masked && post && !post.kind && (
        <>
          <button
            type="button"
            aria-label={(hit.saved ? 'Unsave ' : 'Save ') + post.title}
            aria-pressed={!!hit.saved}
            className="size-8 rounded-lg text-(--soft) hover:text-(--accent) aria-pressed:text-(--accent)"
            onClick={() => {
              const reader = useReader.getState()
              // The stored URL can have an old campaign parameter or fragment.
              const previous = hit.saved && reader.saved.find((p) => postKey(p.url) === hit.id)
              reader.save(previous || post)
            }}
          >
            <Bookmark fill={hit.saved ? 'currentColor' : 'none'} />
          </button>
          <QueueButton post={post} />
        </>
      )}
    </li>
  )
}

type Status = {
  loading: boolean
  error: boolean
  page?: { total: number; next: number | null; restarted?: boolean }
  more: () => void
}
function Group({
  title,
  hits,
  request,
  close,
  partial = false
}: {
  title: string
  hits: Hit[]
  request?: Status
  close: () => void
  partial?: boolean
}) {
  const [limit, setLimit] = useState(batch)
  const more = request?.page?.next != null
  const count = partial ? hits.length + (more ? '+' : '') : (request?.page?.total ?? hits.length)
  return (
    <section className="py-3 [border-bottom:1px_solid_var(--line)] last:border-0">
      <h3 className="px-2 mb-1 font-semibold text-(--mint-11) text-xs" aria-live="polite">
        {title} · {request?.loading && !hits.length ? 'Searching…' : count}
      </h3>
      {request?.page?.restarted && (
        <p role="status" className="p-2 text-xs text-(--soft)">
          The index changed. Showing the latest first page.
        </p>
      )}
      <ul>
        {hits.slice(0, limit).map((hit) => (
          <Result online={!!request} key={hit.id} hit={hit} close={close} />
        ))}
      </ul>
      {request?.error ? (
        <p
          role="alert"
          className="p-2 flex items-center justify-between gap-2 text-sm text-(--amber-11)"
        >
          {title} unavailable.
          <button type="button" onClick={request.more} className="underline min-h-8">
            Retry {title}
          </button>
        </p>
      ) : request?.loading ? (
        <p className="p-2 text-xs text-(--soft)">Checking {title.toLowerCase()}…</p>
      ) : limit < hits.length || more ? (
        <button
          type="button"
          className="min-h-9 px-2 text-sm text-(--mint-11) hover:underline"
          onClick={() => {
            if (limit >= hits.length && more) request.more()
            setLimit((n) => n + batch)
          }}
        >
          More {title.toLowerCase()}
          {partial && more ? ' · partial results' : ''}
        </button>
      ) : (
        !hits.length && (
          <p className="text-sm px-2 py-1 text-(--soft)">No matching {title.toLowerCase()}.</p>
        )
      )}
    </section>
  )
}

export function SearchResults({
  masked,
  plan,
  scope,
  close
}: {
  masked: boolean
  plan: DiscoveryQuery
  scope: Scope
  close: () => void
}) {
  const { prefs, failed } = useProfile()
  const { saved, snapshots } = usePreferences()
  const { saved: posts, read: readList } = useReader()
  const read = useMemo(() => new Set(readList), [readList])
  const savedPosts = useMemo(() => new Set(posts.map((p) => postKey(p.url))), [posts])
  const favorites = useMemo(() => new Set(saved.map(resourceKey)), [saved])
  const local = scope === 'Library' || plan.saved
  const wantLibrary = !masked && (local || scope === 'All')
  const wantResources = !local && (scope === 'All' || scope === 'Resources') && !articlesOnly(plan)
  const wantArticles = !local && (scope === 'All' || scope === 'Articles')
  const personal = plan.following || plan.unread
  const filter = useMemo(() => visibility(masked ? initial : prefs), [masked, prefs])
  const filters = useMemo(
    () => (p: Post) =>
      filter.visible(p) &&
      (!plan.following || filter.follows(p)) &&
      (!plan.unread || !read.has(p.url)),
    [filter, plan.following, plan.unread, read]
  )
  const resources = usePublic<Entry>('resources', plan, wantResources)
  const articles = usePublic<Post>('articles', plan, wantArticles, personal ? filters : undefined)
  const library = useMemo(
    () => (wantLibrary ? localResults(plan, { prefs, saved, snapshots, posts, read }) : []),
    [prefs, plan, wantLibrary, saved, snapshots, posts, read]
  )
  const seen = new Set<string>()
  const unique = (item: Hit) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  }
  const catalogs = (resources.page?.rows ?? [])
    .map((row) => resourceHit(row, !masked && favorites.has(resourceKey(row.url))))
    .filter(unique)
  const feed = (articles.page?.rows ?? [])
    .filter(filters)
    .map((p) => articleHit(p, !masked && savedPosts.has(postKey(p.url))))
    .filter(unique)
  const privateHits = library.filter(
    (hit) =>
      !(
        plan.saved &&
        ((scope === 'Articles' && !hit.post) || (scope === 'Resources' && hit.post))
      ) && unique(hit)
  )
  const summary = searchSummary(plan)
  return (
    <>
      {summary && <p className="text-xs px-2 py-2 text-(--soft) wrap-anywhere">{summary}</p>}
      {plan.facets.independent && (
        <p className="text-xs px-2 text-(--soft)">
          Partial coverage · Only catalog sites reviewed as independent.
        </p>
      )}
      {articlesOnly(plan) && !local && scope !== 'Articles' && (
        <p className="p-2 text-sm text-(--soft)">
          These filters need article metadata.{' '}
          {scope === 'Resources' ? 'Choose Articles or All.' : 'Resource listings are excluded.'}
        </p>
      )}
      {wantResources && (
        <Group
          key={'resources-' + resources.page?.version}
          title="Resources"
          hits={catalogs}
          request={resources}
          close={close}
        />
      )}
      {wantArticles && (
        <Group
          key={'articles-' + articles.page?.version}
          title="Articles"
          hits={feed}
          request={articles}
          close={close}
          partial={personal || feed.length !== articles.page?.rows.length}
        />
      )}
      {wantLibrary && (
        <>
          {failed && <p role="alert">Local profile unavailable. Check storage in Profile.</p>}
          <Group title="Library" hits={privateHits} close={close} />
        </>
      )}
    </>
  )
}
