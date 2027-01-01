import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Shuffle } from 'lucide-react'
import type { Post } from '../../../shared/rss/posts'
import { initial } from '../profile/local'
import { useReader } from '../rss/state'
import { defaults, filterParams, readFilters } from '../rss/filters'
import { useProfile } from '../profile/state'
import { QueueButton, ReadingLink } from '../profile/queue'
import { eligibleArticle, filterSaved, sampleArticle } from './picker'
import type { PublicPage } from './search'

const recentKey = 'csbuddy-suggestions'
function recent() {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(recentKey) ?? '[]')
    return Array.isArray(rows)
      ? rows.filter((u): u is string => typeof u === 'string' && !!URL.parse(u)).slice(-50)
      : []
  } catch {
    return []
  }
}
export function RandomPicker({ masked }: { masked: boolean }) {
  const [broad, widen] = useState(location.pathname !== '/rss')
  const [options, setOptions] = useState(() => ({ attempt: 0, ignoreRecent: false }))
  const [state, setState] = useState<{ post?: Post; error?: boolean }>()
  const history = useRef<string[]>([])
  const ready = useProfile((s) => s.ready)
  const { attempt, ignoreRecent } = options
  useEffect(() => {
    if (!ready) return
    const c = new AbortController()
    const filters = broad ? defaults : readFilters(new URLSearchParams(location.search))
    const since = filters.days
      ? new Date(Date.now() - Number(filters.days) * 86400000).toISOString()
      : ''
    const params = filterParams(filters, since)
    const { saved, read } = useReader.getState()
    const { prefs } = useProfile.getState()
    const eligible = eligibleArticle(
      masked ? initial : prefs,
      masked ? [] : read,
      masked || options.ignoreRecent ? history.current : [...recent(), ...history.current]
    )
    async function pick() {
      if (filters.tab === 'Saved')
        return sampleArticle(filterSaved(saved, filters, since), eligible)
      let restarted = false
      for (;;) {
        const request = await fetch('/rss/search.json?' + params, {
          signal: c.signal,
          credentials: 'omit'
        })
        if (request.status === 409 && !restarted) {
          restarted = true
          params.delete('version')
          params.delete('after')
          continue
        }
        if (!request.ok) throw Error()
        const data: PublicPage<Post> = await request.json()
        const chosen = sampleArticle(data.rows, eligible)
        if (chosen || data.next == null) return chosen
        params.set('version', data.version)
        params.set('after', String(data.next))
      }
    }
    setState(undefined)
    void pick()
      .then((post) => {
        if (c.signal.aborted) return
        if (post) {
          history.current.push(post.url)
          try {
            if (!masked)
              localStorage.setItem(recentKey, JSON.stringify([...recent(), post.url].slice(-50)))
          } catch {
            /* Use the session list. */
          }
        }
        setState({ post })
      })
      .catch(() => {
        if (!c.signal.aborted) setState({ error: true })
      })
    return () => c.abort()
  }, [broad, options, ready, masked])
  const post = state?.post
  const again = () => setOptions({ attempt: attempt + 1, ignoreRecent })
  return (
    <div className="grid gap-4">
      <p className="text-sm text-(--soft)">
        {masked ? (
          'One public pick, balanced by publisher.'
        ) : (
          <>
            {broad ? 'Current RSS feed' : 'Current RSS view'} · One unread pick from the first
            available batch, balanced by publisher. Skips queued, hidden, muted and recently
            suggested articles.
          </>
        )}
      </p>
      {!state ? (
        <p role="status" className="py-5">
          {masked ? 'Looking for an article…' : 'Looking for an unread article…'}
        </p>
      ) : state.error ? (
        <p role="alert">
          Couldn’t load articles.{' '}
          <button type="button" className="text-(--mint-11) underline" onClick={again}>
            Retry
          </button>
        </p>
      ) : post ? (
        <div className="grid gap-3 p-5 rounded-2xl bg-(--slate-3) wrap-anywhere">
          <div className="text-sm text-(--mint-11)">
            {post.source.name} · {post.source.topic}
          </div>
          <h3 className="text-xl font-semibold tracking-tight">{post.title}</h3>
          {!!post.summary && !post.webOnly && (
            <p className="text-sm text-(--soft)">Publisher excerpt · {post.summary}</p>
          )}
          <div className="flex flex-wrap gap-3 items-center text-sm mt-2">
            <ReadingLink
              random
              item={post}
              className="rounded-lg bg-(--mint-9) text-(--slate-1)! font-semibold min-h-10 px-3 gap-2"
            >
              Open article <ArrowUpRight />
            </ReadingLink>
            {!masked && <QueueButton post={post} label />}
            <button
              type="button"
              className="ml-auto min-h-10 gap-2 text-(--mint-11)"
              onClick={again}
            >
              <Shuffle /> Another
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 text-sm py-4">
          <p>
            {masked ? 'No more eligible articles here.' : 'No more eligible unread articles here.'}
          </p>
          {!broad && (
            <button type="button" className="text-(--mint-11)" onClick={() => widen(true)}>
              Try all publishers
            </button>
          )}
          {!masked && !ignoreRecent && (
            <button
              type="button"
              className="text-(--mint-11)"
              onClick={() => setOptions({ attempt: attempt + 1, ignoreRecent: true })}
            >
              Include suggestions from earlier visits
            </button>
          )}
        </div>
      )}
    </div>
  )
}
