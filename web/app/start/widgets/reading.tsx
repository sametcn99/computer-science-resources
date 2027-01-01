import { BookOpen, ArrowUpRight, X, CheckCheck, Undo2 } from 'lucide-react'
import { useReader } from '../../rss/state'
import { useState } from 'react'
import { ReadingLink, QueueButton } from '../../profile/queue'
import { enabled } from '../../discovery/features'
import { countAction } from '../../discovery/device'
import { openFinder } from '../../discovery/launcher'
import { forget, remember, useActivity } from '../activity'
import { List } from '../shared'
import type { Board } from '../use-dashboard'
import type { Edit } from '../header'
import { heading, line, items, label, title, muted, small, dt } from '../ui'

function ReadToggle({ item, read }: { item: { url: string; title: string }; read: boolean }) {
  const action = read ? 'Mark as unread' : 'Mark as read'
  return (
    <button
      type="button"
      className={small}
      title={action}
      aria-label={action + ' · ' + item.title}
      onClick={() => useReader.getState().mark([item.url], !read, true)}
    >
      {read ? <Undo2 /> : <CheckCheck />}
    </button>
  )
}
function Continue({
  board,
  edit,
  topic
}: {
  board: Board
  edit: Edit
  topic: (id: string) => void
}) {
  const { history, searches } = board.settings
  const recent = useActivity().recent.filter((row) =>
    row.kind === 'search' ? searches : history && (row.kind !== 'topic' || enabled('learning'))
  )
  const [limit, set] = useState(5)
  return (
    <>
      {recent.length > 0 && (
        <button className={small} type="button" onClick={() => edit('Activity')}>
          Manage history
        </button>
      )}
      {!recent.length && (
        <div className="py-4">
          <p className={muted}>
            Remember links, topics or searches here on this device. Opening a link never completes a
            queue item.
          </p>
          <button className={small} type="button" onClick={() => edit('Activity')}>
            Manage history
          </button>
        </div>
      )}
      <ol className={items}>
        {recent.slice(0, limit).map((row) => {
          const content = (
            <span className="min-w-0">
              <span className={title}>
                {row.kind === 'topic' ? row.name.replaceAll('-', ' ') : row.name}
              </span>
              <span className={label}>
                {row.kind === 'search' ? 'Search' : 'Last opened'} · {dt(row.at)}
              </span>
            </span>
          )
          return (
            <li key={row.kind + (row.url ?? row.name)} className="flex items-center gap-2">
              {row.url ? (
                <a
                  href={row.url}
                  className={line}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => remember(row)}
                  onAuxClick={(e) => {
                    if (e.button === 1) remember(row)
                  }}
                >
                  {content}
                </a>
              ) : (
                <button
                  type="button"
                  className={line + ' text-left justify-start'}
                  onClick={() =>
                    row.kind === 'topic'
                      ? topic(row.name)
                      : openFinder({ scope: row.scope, query: row.name })
                  }
                >
                  {content}
                </button>
              )}
              <button
                type="button"
                aria-label={'Forget ' + row.name}
                className={small}
                onClick={() => forget(row)}
              >
                <X />
              </button>
            </li>
          )
        })}
      </ol>
      {limit < recent.length && (
        <button type="button" className={small} onClick={() => set(limit + 5)}>
          Show more history
        </button>
      )}
    </>
  )
}
export function Reading({
  board,
  edit,
  topic
}: {
  board: Board
  edit: Edit
  topic: (id: string) => void
}) {
  const { today, privateView, prefs, loading, canLoadPosts, more } = board
  const [tab, select] = useState('For you')
  const view = privateView ? tab : 'For you'
  const rows =
    view === 'Queue'
      ? prefs.queue.map((item) => ({ item, reason: 'Queued', publisher: item.publisher }))
      : today
  return (
    <>
      <h2 className={heading}>
        <BookOpen className="text-(--mint-10)" />
        {privateView ? 'Reading today' : 'Latest articles'}
        {privateView && enabled('queue') && (
          <a
            href="/profile#queue"
            className="text-xs font-normal text-(--soft) hover:text-(--mint-11) ml-auto gap-1"
          >
            Manage
            <ArrowUpRight />
          </a>
        )}
      </h2>
      {privateView && (
        <div className="flex flex-wrap gap-1 mt-2">
          {['For you', 'Continue', ...(enabled('queue') ? ['Queue'] : []), 'Saved'].map((key) => (
            <button
              key={key}
              type="button"
              className="min-h-9 px-2 max-440:px-1.5 rounded-md text-xs font-medium text-(--soft) hover:bg-(--slate-4) aria-pressed:bg-(--mint-3) aria-pressed:text-(--mint-11)"
              aria-pressed={tab === key}
              onClick={() => {
                if (key === 'Queue' && key !== tab) countAction('start_queue_opened')
                select(key)
              }}
            >
              {key}
            </button>
          ))}
        </div>
      )}
      {view === 'Continue' ? (
        <Continue board={board} edit={edit} topic={topic} />
      ) : view === 'Saved' ? (
        <List posts={board.saved} cards={board.savedCards} />
      ) : (
        <>
          <ol className={items}>
            {rows.map(({ item, reason, publisher }, i) => (
              <li key={item.url} className="flex gap-2 items-center" data-command-target="">
                <ReadingLink item={item} className={line}>
                  <span className="text-xs font-mono text-(--mint-11)">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0">
                    <span className={title}>{item.title}</span>
                    <span className={label}>
                      {reason} · {publisher}
                      {'published' in item && item.published
                        ? ' · ' +
                          new Date(item.published).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric'
                          })
                        : ''}
                    </span>
                  </span>
                </ReadingLink>
                {privateView && <ReadToggle item={item} read={board.read.includes(item.url)} />}
                {privateView && 'source' in item && <QueueButton post={item} />}
              </li>
            ))}
          </ol>
          {!rows.length && (
            <div className="py-4">
              <p className={muted}>
                {loading
                  ? 'Loading articles…'
                  : view === 'Queue'
                    ? 'Add articles from RSS to plan your next read.'
                    : 'You’re caught up here. Explore today’s resources or browse RSS.'}
              </p>
              <a href="/rss" className={small}>
                Browse RSS <ArrowUpRight />
              </a>
            </div>
          )}
          {privateView &&
            view === 'For you' &&
            canLoadPosts &&
            (!rows.length || rows.some((row) => row.reason === 'Explore')) && (
              <button
                type="button"
                disabled={loading}
                className={small}
                onClick={() => more('posts')}
              >
                Look for more followed articles
              </button>
            )}
        </>
      )}
    </>
  )
}
