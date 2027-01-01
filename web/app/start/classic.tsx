'use client'
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Library,
  Search,
  Shuffle,
  SquareArrowOutUpRight
} from 'lucide-react'
import { Wordmark } from '../wordmark'
import { siteLogoPath } from '../shared'
import { QueueButton, ReadingLink } from '../profile/queue'
import { enabled } from '../discovery/features'
import { setOption } from '../discovery/device'
import { openFinder, prepareFinder } from '../discovery/launcher'

import { box, small, heading, line, label, title, items } from './ui'
import { useDashboard } from './use-dashboard'
import { Mark } from '../mark'
import { Activity, ReadingMark, Setup } from './shared'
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

export default function Classic() {
  const board = useDashboard()
  const {
    active,
    privateView,
    ready,
    now,
    select,
    warn,
    hidden,
    failed,
    temporary,
    transient,
    networkError,
    data,
    retry,
    restarted,
    today,
    loading,
    canLoadPosts,
    more,
    picks
  } = board
  return (
    <main className="min-h-dvh pb-8 [background:radial-gradient(ellipse_at_top,rgba(50,190,155,0.075),transparent_56%)]">
      <div className="max-w-[1640px] p-[0_var(--gap)] m-auto">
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
        <div className="relative mx-auto max-w-[680px] mb-8">
          {enabled('search') ? (
            <>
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
                <span className="hidden max-620:block">Search resources</span>
              </button>
              <kbd
                aria-hidden
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 max-620:hidden text-(--soft) text-xs px-2 py-1 rounded-lg bg-(--slate-4)"
              >
                Ctrl / ⌘ K
              </kbd>
            </>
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
                  {today.map(({ item, publisher, reason }) => (
                    <li key={item.url} className="flex items-center gap-2" data-command-target="">
                      <ReadingLink item={item} className={line}>
                        <ReadingMark item={item} board={board} />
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
                        <Mark row={post?.source ?? card} />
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
            {privateView && <Activity board={board} classic />}
          </>
        )}
        <Setup />
      </div>
    </main>
  )
}
