'use client'
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Library,
  Search,
  Shuffle,
  SquareArrowOutUpRight
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Wordmark } from '../wordmark'
import { siteLogoPath } from '../shared'
import { useReader } from '../rss/state'
import { usePreferences } from '../store'
import { initial } from '../profile/local'
import { useProfile } from '../profile/state'
import { QueueButton, ReadingLink } from '../profile/queue'
import { enabled } from '../discovery/features'
import {
  useDeviceOption,
  useVisit,
  setOption,
  countAction,
  VisitSettings
} from '../discovery/device'
import { useLibraryHydration } from '../discovery/hydrate'
import { openFinder, prepareFinder } from '../discovery/launcher'
import { type Card, type StoryPost, dashboard } from '../discovery/brief'
import { resourceHit } from '../discovery/library'
import { useBrief, useClock } from './use-brief'

const box =
  'min-w-0 rounded-2xl border border-solid border-(--slate-6) bg-(--slate-2) p-[clamp(16px,2.6vw,26px)]'
const small =
  'gap-2 min-h-10 px-2 text-sm rounded-lg text-(--soft) hover:text-(--mint-11) hover:bg-(--slate-3)'
const heading = 'flex items-center gap-2.5 font-semibold text-lg tracking-tight'
const line = 'group flex-1 min-w-0 gap-3 rounded-lg py-3 hover:text-(--mint-11)'
const label = 'block text-xs font-normal text-(--soft) mt-1 truncate'
const title = 'line-clamp-2 font-medium wrap-anywhere leading-snug'
const items = 'list-none m-0 p-0 mt-3 [&>li+li]:[border-top:1px_solid_var(--line)]'
const dt = (time: number | string) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
function Time({ now }: { now?: number }) {
  const date = now === undefined ? null : new Date(now)
  const clock = date?.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) ?? '--:--'
  return (
    <div className="text-center my-[clamp(20px,4.4vh,64px)]">
      <time
        dateTime={date?.toISOString()}
        className="block text-[clamp(64px,10vw,94px)] leading-none font-[530] tracking-[-0.07em] tabular-nums"
      >
        {clock.slice(0, 2)}
        <span className="text-(--mint-9)">:</span>
        {clock.slice(3)}
      </time>
      <p className="text-base text-(--soft) mt-2">
        {date?.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) ??
          'Local time'}
      </p>
    </div>
  )
}
function Setup() {
  const [copied, copy] = useState('')
  return (
    <details className="mt-5 text-sm text-(--soft)">
      <summary className="cursor-pointer w-fit min-h-9 hover:text-(--mint-11)">
        Use this page as your homepage
      </summary>
      <p>
        Copy this URL into your browser’s homepage or startup settings. Replacing every new tab may
        require a separate extension.
      </p>
      <div className="flex flex-wrap gap-2 items-center my-2">
        <button
          type="button"
          className={small}
          onClick={async () => {
            const url = location.origin + '/start'
            try {
              await navigator.clipboard.writeText(url)
              copy('Copied')
            } catch {
              copy(url)
            }
          }}
        >
          {copied === 'Copied' ? <Check /> : <Copy />}Copy start URL
        </button>
        <span className="select-all wrap-anywhere" role="status">
          {copied}
        </span>
      </div>
      <div className="max-w-sm [&_label]:flex [&_label]:justify-between [&_label]:items-center">
        <VisitSettings />
      </div>
    </details>
  )
}

function List({ posts, cards }: { posts: StoryPost[]; cards: Card[] }) {
  const [limit, setLimit] = useState(24)
  return (
    <>
      <ul className={items}>
        {posts.slice(0, limit).map((row) => (
          <li key={row.url} className="flex gap-2 items-center" data-command-target="">
            <ReadingLink item={row} className={line}>
              <span className="min-w-0">
                <span className={title}>{row.title}</span>
                <span className={label}>
                  {row.source.name}
                  {row.published && ' · ' + dt(row.published)}
                </span>
              </span>
              <ArrowUpRight className="ml-auto" />
            </ReadingLink>
            {!row.kind && <QueueButton post={row} />}
          </li>
        ))}
        {cards.slice(0, Math.max(0, limit - posts.length)).map((row) => (
          <li key={row.url}>
            <a className={line} href={row.href}>
              <span className="min-w-0">
                <span className={title}>{row.name}</span>
                <span className={label}>
                  {row.topic}
                  {row.addedAt && ' · ' + dt(row.addedAt)}
                </span>
              </span>
              <ArrowUpRight className="ml-auto" />
            </a>
          </li>
        ))}
      </ul>
      {posts.length + cards.length === 0 && (
        <p className="py-4 text-(--soft)">No matching items in this selection.</p>
      )}
      {posts.length + cards.length > limit && (
        <button type="button" className={small} onClick={() => setLimit((n) => n + 24)}>
          Show more items
        </button>
      )}
    </>
  )
}

type Selection = 'unread' | 'saved' | 'published' | 'added'
export default function Dashboard() {
  const active = enabled('start')
  useLibraryHydration()
  const { ready, failed, prefs } = useProfile()
  const { saved, read } = useReader()
  const { saved: favorites, snapshots, stacked } = usePreferences()
  const hidden = useDeviceOption('hide-personal', '0', '1') === '1'
  const privateView = ready && !hidden
  const stories = useDeviceOption('stories') === '1' && enabled('stories') && !stacked
  const { visit, off, temporary } = useVisit()
  const now = useClock()
  const { data, loading, failed: networkError, more, retry, restarted } = useBrief(active)
  const [selection, select] = useState<Selection>()
  const [transient, warn] = useState(false)
  const date = new Date(now ?? 0)
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  const personal = privateView ? prefs : initial
  const { today, picks, unread, published, added, partialResources } = useMemo(
    () =>
      dashboard(
        data,
        personal,
        privateView ? read : [],
        visit,
        day,
        stories,
        now ?? 0,
        privateView ? favorites : [],
        privateView ? saved : [],
        enabled('queue')
      ),
    [data, personal, privateView, read, visit, day, stories, now, favorites, saved]
  )
  const savedCards = useMemo(
    () =>
      favorites.map((url) => {
        const row = snapshots[url]?.row
        return row
          ? { ...row, href: resourceHit(row, true).href }
          : { url, name: url, topic: 'Favorite link', addedAt: '', href: url }
      }),
    [favorites, snapshots]
  )
  const hasHistory = privateView && !off && !!visit?.previous
  const canShowRSS = !!data && !data.unavailable
  const canLoadPosts = data?.nextPosts != null
  const tabs: {
    id: Selection
    name: string
    posts: StoryPost[]
    cards: Card[]
    partial?: boolean
    part?: 'posts' | 'resources'
  }[] = []
  if (canShowRSS)
    tabs.push({
      id: 'unread',
      name: 'Unread articles',
      posts: unread,
      cards: [],
      partial: canLoadPosts,
      part: 'posts'
    })
  tabs.push({ id: 'saved', name: 'Saved items', posts: saved, cards: savedCards })
  if (hasHistory) {
    if (canShowRSS)
      tabs.push({
        id: 'published',
        name: 'New articles',
        posts: published,
        cards: [],
        partial: canLoadPosts,
        part: 'posts'
      })
    if (data)
      tabs.push({
        id: 'added',
        name: 'New resources',
        posts: [],
        cards: added,
        partial: partialResources,
        part: 'resources'
      })
  }
  const selected = tabs.find((t) => t.id === selection)
  useEffect(() => {
    if (active) countAction('start_used')
  }, [active])
  return (
    <main className="min-h-dvh pb-8 [background:radial-gradient(ellipse_at_top,rgba(50,190,155,0.075),transparent_56%)]">
      <div className="w-[min(960px,92%)] mx-auto">
        <nav aria-label="Start" className="flex items-center flex-wrap gap-1 min-h-[70px] py-3">
          <a href="/" className="mr-auto font-bold tracking-tight text-xl gap-2">
            {/* biome-ignore lint/performance/noImgElement: The shared logo is a local SVG. */}
            <img width="30" height="30" src={siteLogoPath} alt="" />
            <Wordmark />
          </a>
          <a href="/resources" className={small}>
            Resources
          </a>
          <a href="/rss" className={small}>
            RSS
          </a>
          <a href="/profile" className={small} aria-label="Library">
            <Library />
            <span className="max-620:hidden">Library</span>
          </a>
        </nav>
        <h1 className="sr-only">CSBuddy Start</h1>
        <Time now={now} />
        <div className="mx-auto max-w-[680px] mb-8">
          {enabled('search') ? (
            <button
              type="button"
              className="w-full min-h-16 gap-3 text-left justify-start rounded-2xl px-5 border border-solid border-(--slate-7) bg-(--slate-2) hover:border-(--mint-8) text-base text-(--soft) shadow-xl shadow-black/10"
              aria-label="Search resources, articles and your library"
              aria-keyshortcuts="Control+k Meta+k"
              onFocus={prepareFinder}
              onPointerEnter={prepareFinder}
              onClick={() => openFinder({ scope: 'All', query: '' })}
            >
              <Search className="text-(--mint-10) size-5!" />
              <span className="max-620:hidden">Search resources, articles and your library</span>
              <span className="hidden max-620:block">Search computer science…</span>
              <kbd className="ml-auto max-620:hidden text-xs px-2 py-1 rounded-lg bg-(--slate-4)">
                Ctrl / ⌘ K
              </kbd>
            </button>
          ) : (
            <a href="/resources" className={small}>
              <Search />
              Search computer science resources
            </a>
          )}
        </div>
        {active && (
          <>
            <div className="flex justify-between items-center flex-wrap gap-1 mb-2">
              <div className="flex items-center gap-1">
                {enabled('random') && (
                  <button
                    type="button"
                    className={small + ' text-(--mint-11)'}
                    onClick={() => openFinder({ random: true, query: '' })}
                  >
                    <Shuffle />
                    Surprise me
                  </button>
                )}
              </div>
              <button
                type="button"
                className={small}
                disabled={!ready}
                onClick={() => {
                  select(undefined)
                  warn(!setOption('hide-personal', hidden ? '0' : '1'))
                }}
              >
                {hidden ? <Eye /> : <EyeOff />}
                {hidden ? 'Show personal items' : 'Hide personal items'}
              </button>
            </div>
            {(failed || temporary || transient) && (
              <p role="status" className="mb-4 text-sm text-(--amber-11)">
                Storage is restricted. Some changes may only last for this page.
              </p>
            )}
            {(networkError || data?.unavailable) && (
              <div role="alert" className="flex items-center gap-2 mb-3 text-(--amber-11)">
                {networkError ? 'Couldn’t refresh public items.' : 'RSS is unavailable.'}{' '}
                <button type="button" className={small} onClick={retry}>
                  Retry
                </button>
              </div>
            )}
            {restarted && (
              <p role="status" className="mb-3 text-(--soft)">
                The publication changed. Refreshed both lists.
              </p>
            )}
            <div className="grid grid-cols-2 max-700:grid-cols-1 gap-4">
              <section className={box}>
                <h2 className={heading}>
                  <BookOpen className="text-(--mint-10)" />
                  {privateView ? 'Reading today' : 'Latest articles'}
                  {privateView && enabled('queue') && (
                    <a
                      href="/profile#queue"
                      className="ml-auto gap-1 text-sm text-(--soft) hover:text-(--mint-11)"
                    >
                      Queue <ArrowUpRight />
                    </a>
                  )}
                </h2>
                <ol className={items}>
                  {today.map(({ item, publisher, reason }, i) => (
                    <li key={item.url} className="flex items-center gap-2" data-command-target="">
                      <ReadingLink item={item} className={line}>
                        <span className="font-mono text-xs text-(--mint-11)">0{i + 1}</span>
                        <span className="min-w-0">
                          <span className={title}>{item.title}</span>
                          <span className={label}>
                            {reason} · {publisher}
                          </span>
                        </span>
                      </ReadingLink>
                      {privateView &&
                        ('source' in item ? (
                          <QueueButton post={item} />
                        ) : (
                          <BookOpen className="text-(--soft) size-4!" />
                        ))}
                    </li>
                  ))}
                </ol>
                {!today.length &&
                  (loading ? (
                    <p role="status" className="py-5 text-(--soft)">
                      Loading articles…
                    </p>
                  ) : (
                    <div className="grid gap-2 py-5 text-(--soft)">
                      <p>
                        {privateView
                          ? 'No queued or unread picks here yet.'
                          : 'No current articles available.'}
                      </p>
                      {privateView && canLoadPosts && (
                        <button type="button" className={small} onClick={() => more('posts')}>
                          Look for more followed articles
                        </button>
                      )}
                      <a href="/rss" className="text-(--mint-11) gap-2">
                        Browse RSS <ArrowUpRight />
                      </a>
                    </div>
                  ))}
              </section>
              <section className={box}>
                <h2 className={heading}>
                  <Compass className="text-(--violet-11)" />
                  Worth discovering
                </h2>
                <ul className={items}>
                  {picks.map(({ card, reason, post }) => {
                    const content = (
                      <>
                        <span className="min-w-0">
                          <span className={title}>{card.name}</span>
                          <span className={label}>
                            {reason} · {card.topic}
                          </span>
                        </span>
                        <SquareArrowOutUpRight className="ml-auto size-4! text-(--soft) group-hover:text-(--violet-11)" />
                      </>
                    )
                    return (
                      <li key={card.url}>
                        {post ? (
                          <ReadingLink item={post} className={line}>
                            {content}
                          </ReadingLink>
                        ) : (
                          <a href={card.href} className={line}>
                            {content}
                          </a>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {!picks.length &&
                  (loading ? (
                    <p className="py-5 text-(--soft)">Finding resources…</p>
                  ) : (
                    <a href="/resources" className="py-5 text-(--mint-11)">
                      Browse the catalog <ArrowUpRight />
                    </a>
                  ))}
              </section>
            </div>
            {privateView && (
              <section className="mt-5" aria-label="Reading activity">
                <div className="flex flex-wrap gap-2">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="grow rounded-xl px-3 min-h-12 border border-solid border-(--slate-5) text-sm gap-2 hover:bg-(--slate-3) aria-expanded:bg-(--mint-3) aria-expanded:border-(--mint-7)"
                      aria-expanded={t.id === selection}
                      onClick={() => select(t.id === selection ? undefined : t.id)}
                    >
                      <strong className="font-semibold text-(--mint-11) tabular-nums">
                        {t.cards.length + t.posts.length}
                        {t.partial ? '+' : ''}
                      </strong>
                      {t.name}
                    </button>
                  ))}
                </div>
                <div className="text-sm text-(--soft) mt-4 grid gap-1">
                  {hasHistory && visit?.previous ? (
                    <p>
                      Published since {dt(visit.previous)} through {dt(visit.start)} · Resources use
                      the date added.
                    </p>
                  ) : (
                    !off && (
                      <p>
                        Welcome. Queue an article in RSS or follow a publisher to personalize this
                        page. Return after 30 minutes away to see what’s new.
                      </p>
                    )
                  )}
                  {!!data && (
                    <p>
                      RSS covers up to 20 dated articles per feed in 30 days.{' '}
                      {data.updated && 'Updated ' + dt(data.updated) + '.'}{' '}
                      {tabs.some((t) => t.partial) &&
                        'A + indicates a partial count. Open a list to load more.'}
                    </p>
                  )}
                </div>
                {selected && (
                  <div className={box + ' mt-4'}>
                    <div className="flex items-center gap-3">
                      <h2 className={heading}>{selected.name}</h2>
                      <button
                        type="button"
                        className={small + ' ml-auto'}
                        onClick={() => select(undefined)}
                      >
                        Close list
                      </button>
                    </div>
                    <List key={selected.id} posts={selected.posts} cards={selected.cards} />
                    {selected.partial && selected.part && (
                      <button
                        type="button"
                        className={small + ' text-(--mint-11)'}
                        disabled={loading}
                        onClick={() => more(selected.part!)}
                      >
                        {loading ? 'Loading…' : 'Load more ' + selected.part}
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
        <Setup />
      </div>
    </main>
  )
}
