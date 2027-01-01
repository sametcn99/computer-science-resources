import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  Pin,
  Plus,
  RefreshCw
} from 'lucide-react'
import { useState } from 'react'
import { articleIdentity } from '../../../../shared/rss/links'
import { Mark } from '../../mark'
import { notify } from '../../notice'
import { usePreferences } from '../../store'
import { countAction } from '../../discovery/device'
import type { Card } from '../../discovery/brief'
import { ReadingLink } from '../../profile/queue'
import { pin } from '../preferences'
import type { Board } from '../use-dashboard'
import { heading, items, line, label, title, small, muted, chip } from '../ui'

function Actions({ row }: { row: Card }) {
  const saved = usePreferences((s) => s.saved.includes(row.url))
  const toggle = usePreferences((s) => s.toggle)
  const name = (saved ? 'Unsave ' : 'Save ') + row.name
  return (
    <div className="flex gap-1 items-center">
      {row.entry && (
        <button
          type="button"
          className={small + ' aria-pressed:text-(--mint-11)'}
          title={name}
          aria-label={name}
          aria-pressed={saved}
          onClick={() => {
            if (!row.entry) return
            toggle(row.entry)
            if (!saved && usePreferences.getState().saved.includes(row.url))
              countAction('start_resource_saved')
          }}
        >
          <Bookmark className={saved ? 'fill-current' : ''} />
        </button>
      )}
      <button
        type="button"
        className={small}
        aria-label={'Pin ' + row.name}
        title="Pin to Start"
        onClick={() => notify(pin(row))}
      >
        <Pin />
      </button>
    </div>
  )
}

export function Discover({ board }: { board: Board }) {
  const { picks, loading, rotate, privateView } = board
  return (
    <>
      <h2 className={heading}>
        <Compass className="text-(--violet-11)" />
        Worth discovering
        <button
          type="button"
          className={small + ' ml-auto'}
          onClick={() => rotate((n) => n + 1)}
          title="Show another selection"
          aria-label="Show another selection"
        >
          <RefreshCw />
        </button>
      </h2>
      <p className={muted + ' mt-1'}>Hidden gems, practice and research</p>
      <ul className={items}>
        {picks.map(({ card, reason, post }) => {
          const content = (
            <>
              <Mark row={post?.source ?? card} />
              <span className="min-w-0">
                <span className={title}>{card.name}</span>
                <span className={label}>
                  {reason === 'Personal blog' ? 'Hidden gem' : reason} · {card.topic}
                </span>
              </span>
            </>
          )
          return (
            <li key={card.url} className="flex items-center gap-2">
              {post ? (
                <ReadingLink item={post} className={line}>
                  {content}
                  <ArrowUpRight className="ml-auto" />
                </ReadingLink>
              ) : (
                <a href={card.href} className={line}>
                  {content}
                </a>
              )}
              {privateView && !post && <Actions row={card} />}
            </li>
          )
        })}
      </ul>
      {!picks.length &&
        (loading ? (
          <p className={muted}>Finding resources…</p>
        ) : (
          <a href="/resources" className={small}>
            Browse resources →
          </a>
        ))}
    </>
  )
}
export function Recent({ board }: { board: Board }) {
  const [filter, select] = useState('')
  const [start, set] = useState(0)
  const { data, picks, privateView, more, loading, today } = board
  const seen = new Set([
    ...picks.map((p) => articleIdentity(p.card.url)),
    ...today.map((t) => articleIdentity(t.item.publisherUrl ?? t.item.url))
  ])
  const all = (data?.resources ?? []).filter((r) => {
    const id = articleIdentity(r.url)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  const rows = all.filter((r) => !filter || r.topic === filter)
  const current = start >= rows.length ? 0 : start
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={heading}>
          <Plus className="text-(--mint-11)" />
          Recently added
        </h2>
        <a href="/resources" className={small + ' max-700:mr-7'}>
          Browse all <ArrowUpRight />
        </a>
      </div>
      <div className="grid grid-cols-4 max-[880px]:grid-cols-2 max-[480px]:grid-cols-1 gap-3 mt-3">
        {rows.slice(current, current + 4).map((row) => (
          <div className="bg-(--slate-3) rounded-xl p-3 min-w-0 flex flex-col" key={row.url}>
            <a href={row.href} className="flex-col! items-start! gap-2 grow hover:text-(--mint-11)">
              <Mark row={row} />
              <strong className="font-medium wrap-anywhere text-sm">{row.name}</strong>
              <span className={muted}>{row.topic}</span>
            </a>
            <div className="flex justify-between gap-1 items-center mt-1">
              <span className="text-xs text-(--soft)">
                {new Date(row.addedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </span>
              {privateView && <Actions row={row} />}
            </div>
          </div>
        ))}
      </div>
      {!rows.length && (
        <p className={muted}>
          {loading ? 'Loading resources…' : 'No matching resources in this selection.'}
        </p>
      )}
      <div className="flex items-center gap-1 flex-wrap mt-3">
        <select
          className={chip + ' max-w-[min(100%,230px)] bg-(--slate-2) mr-auto'}
          value={filter}
          aria-label="Filter recent resources"
          onChange={(e) => {
            select(e.target.value)
            set(0)
          }}
        >
          <option value="">All topics</option>
          {[...new Set(all.map((r) => r.topic))].sort().map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {data?.nextResources != null && (
          <button
            type="button"
            className={small}
            disabled={loading}
            onClick={() => more('resources')}
          >
            Load more resources
          </button>
        )}
        <button
          type="button"
          className={small}
          disabled={!current}
          aria-label="Previous resources"
          onClick={() => set(current - 4)}
        >
          <ChevronLeft />
        </button>
        <span className="text-xs text-(--soft)" aria-live="polite">
          {rows.length ? current + 1 : 0}–{Math.min(current + 4, rows.length)} of {rows.length}
          {data?.nextResources != null && '+'}
        </span>
        <button
          type="button"
          className={small}
          disabled={current + 4 >= rows.length}
          aria-label="Next resources"
          onClick={() => set(current + 4)}
        >
          <ChevronRight />
        </button>
      </div>
    </>
  )
}
