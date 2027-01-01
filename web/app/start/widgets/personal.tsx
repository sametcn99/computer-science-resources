import { ChartNoAxesColumn, Radio } from 'lucide-react'
import type { Writer } from '../../profile/model'
import { useList } from '../../profile/use-list'
import { useState, useMemo } from 'react'
import { Follow } from '../../profile/follow'
import { preferred } from '../../discovery/brief'
import { Mark } from '../../mark'
import { useActivity } from '../activity'
import { List } from '../shared'
import type { Board } from '../use-dashboard'
import type { Edit } from '../header'
import { small, chip, muted, heading, items, label, title, line } from '../ui'

export function Publishers({ board }: { board: Board }) {
  const { eligible, unread, prefs, canLoadPosts, more, loading, settings } = board
  const [active, toggle] = useState('')
  const [limit, show] = useState(4)
  const sources = new Map(eligible.map((p) => [p.source.url, p.source]))
  // A followed publisher can be absent from the current article window.
  // Match it against the public directory without sending the user's follow list.
  const directory = useList<Writer>(
    '/profile/index.json',
    !!board.data && prefs.follows.some((url) => !sources.has(url))
  )
  const writers = useMemo(
    () => new Map(directory.rows?.map((row) => [row.url, row])),
    [directory.rows]
  )
  const score = (url: string) => {
    const source = sources.get(url)
    return Number(
      preferred([source?.topic, source?.subtopic, source?.name].join(' '), settings.interests)
    )
  }
  const following = !!prefs.follows.length
  const urls = following ? prefs.follows : [...sources.keys()].sort((a, b) => score(b) - score(a))
  const counts = new Map<string, number>()
  for (const p of unread) counts.set(p.source.url, (counts.get(p.source.url) ?? 0) + 1)
  return (
    <>
      <h2 className={heading}>
        <Radio className="text-(--mint-11)" />
        {following ? 'Your publishers' : 'Publishers to follow'}
      </h2>
      <p className={muted + ' mt-2'}>
        {canLoadPosts
          ? 'Unread in loaded articles. + means there may be more.'
          : 'Unread in your current selection.'}
      </p>
      <ul className={items}>
        {urls.slice(0, limit).map((url) => {
          const publisher = sources.get(url) ?? writers.get(url)
          const source = publisher ?? { url, name: new URL(url).hostname }
          return (
            <li key={url}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className={line + ' text-left justify-start'}
                  aria-expanded={active === url}
                  onClick={() => toggle(active === url ? '' : url)}
                >
                  <Mark row={source} local={!publisher} />
                  <span className="min-w-0">
                    <span className={title}>{source.name}</span>
                    <span className={label}>
                      {counts.get(url) ?? 0}
                      {canLoadPosts ? '+' : ''} unread
                    </span>
                  </span>
                </button>
                <Follow url={url} name={source.name} compact={following} />
              </div>
              {active === url && (
                <List posts={unread.filter((p) => p.source.url === url)} cards={[]} />
              )}
            </li>
          )
        })}
      </ul>
      {!urls.length && (
        <a href="/rss" className={small}>
          Browse publishers →
        </a>
      )}
      {urls.length > limit && (
        <button type="button" className={small} onClick={() => show(limit + 6)}>
          More publishers
        </button>
      )}
      {canLoadPosts && (
        <button type="button" disabled={loading} className={small} onClick={() => more('posts')}>
          Load older articles
        </button>
      )}
    </>
  )
}

export function Insights({ board, edit }: { board: Board; edit: Edit }) {
  const { days } = useActivity()
  const { goal, insights } = board.settings
  const week = Array.from({ length: 7 }, (_, i) => board.day - 6 + i).map((day) => ({
    day,
    bucket: days.find((r) => r.day === day)
  }))
  const total = (kind: 'read' | 'saved' | 'done' | 'topics') =>
    week.reduce((n, d) => n + (d.bucket?.[kind].length ?? 0), 0)
  const max = Math.max(1, ...week.map((r) => r.bucket?.read.length ?? 0))
  const counts = new Map<string, number>()
  for (const d of week)
    for (const source of d.bucket?.sources ?? [])
      counts.set(source.name, (counts.get(source.name) ?? 0) + 1)
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3)
  return (
    <>
      <h2 className={heading}>
        <ChartNoAxesColumn className="text-(--mint-11)" />
        Your week
      </h2>
      {insights ? (
        <>
          <p className={muted + ' mt-2'}>Marked as read · last seven days</p>
          <div className="flex items-end gap-2 my-4">
            {week.map(({ day, bucket }) => {
              const value = bucket?.read.length ?? 0
              return (
                <div key={day} className="text-xs flex-1 flex flex-col gap-2 text-center">
                  <span>{value}</span>
                  <span
                    aria-hidden
                    className="rounded-md bg-(--mint-9)"
                    style={{ height: 3 + (70 * value) / max }}
                  />
                  <span className="text-(--soft)">
                    {new Date(day * 86400000).toLocaleDateString(undefined, {
                      timeZone: 'UTC',
                      weekday: 'short'
                    })}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="font-medium">
            {total('read')} read{goal ? ' of ' + goal + ' planned' : ''} · {total('saved')} saved ·{' '}
            {total('done')} completed
          </p>
          <p className={muted}>{total('topics')} topics explored</p>
          {top.length > 0 && (
            <p className={muted + ' wrap-anywhere'}>
              Most opened · {top.map(([name, n]) => name + ' (' + n + ')').join(', ')}
            </p>
          )}
        </>
      ) : (
        <p className={muted + ' my-4'}>
          Enable local reading insights to see your week here. Past activity won’t be reconstructed.
        </p>
      )}
      <button type="button" className={chip + ' mt-4'} onClick={() => edit('Activity')}>
        Activity settings
      </button>
    </>
  )
}
