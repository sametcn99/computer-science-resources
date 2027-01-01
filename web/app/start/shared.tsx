import { Bookmark, Inbox, Newspaper, Layers3, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Copy, Check, ArrowUpRight } from 'lucide-react'
import { QueueButton, ReadingLink } from '../profile/queue'
import type { StoryPost, Card } from '../discovery/brief'
import { Mark } from '../mark'
import type { Queued } from '../profile/local'
import { enabled } from '../discovery/features'
import { VisitSettings, countAction } from '../discovery/device'
import type { Board } from './use-dashboard'
import { box, small, heading, line, label, title, items, dt } from './ui'
export function Setup() {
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
      {enabled('new-tab') && enabled('workspace') && enabled('start') && (
        <div className="my-3 max-w-xl leading-relaxed">
          <a className="text-(--mint-11) py-2" href="/csbuddy-start.zip" download>
            Download the optional new-tab extension (ZIP) ↗
          </a>
          <p>
            Extract the ZIP. In Chromium, open chrome://extensions, enable Developer mode and choose
            Load unpacked. In Firefox, open about:debugging, select This Firefox and load the
            manifest as a temporary add-on. The Firefox installation lasts until restart.
          </p>
          <p className="mt-2">
            Open a new tab to choose automatic navigation. Use extension options to change it, or
            disable or remove CSBuddy Start in your browser’s extensions manager to restore the
            previous page.
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 items-center my-2">
        <button
          type="button"
          className={small}
          onClick={async () => {
            const url = location.origin + '/start'
            try {
              await navigator.clipboard.writeText(url)
              copy('Copied')
              countAction('start_homepage_url_copied')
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

export function ReadingMark({ item, board }: { item: StoryPost | Queued; board: Board }) {
  if ('source' in item) return <Mark row={item.source} />
  // Queue entries omit the source URL. Only look up icons for public matches.
  const source = board.articleSources.get(item.url)
  return <Mark row={source ?? { name: item.publisher, url: item.url }} local={!source} />
}

export function List({
  posts,
  cards,
  savedSources
}: {
  posts: StoryPost[]
  cards: Card[]
  savedSources?: Board['articleSources']
}) {
  const [limit, setLimit] = useState(24)
  return (
    <>
      <ul className={items}>
        {posts.slice(0, limit).map((row) => (
          <li key={row.url} className="flex gap-2 items-center" data-command-target="">
            <ReadingLink item={row} className={line}>
              <Mark
                row={row.source}
                local={!!savedSources && savedSources.get(row.url)?.url !== row.source.url}
              />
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
              <Mark row={row} local={!!savedSources} />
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

export function Activity({ board, classic = false }: { board: Board; classic?: boolean }) {
  const { tabs, selection, select, hasHistory, visit, off, data, selected, loading, more } = board
  return (
    <section className={classic ? 'mt-5' : 'start-activity'} aria-label="Reading activity">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className="grow max-480:basis-[46%] rounded-xl px-3 min-h-12 border border-solid border-(--slate-5) text-sm gap-2 hover:bg-(--slate-3) aria-expanded:bg-(--mint-3) aria-expanded:border-(--mint-7)"
            aria-expanded={t.id === selection}
            onClick={() => select(t.id === selection ? undefined : t.id)}
          >
            {!classic &&
              (t.id === 'saved' ? (
                <Bookmark />
              ) : t.id === 'unread' ? (
                <Inbox />
              ) : t.id === 'published' ? (
                <Newspaper />
              ) : (
                <Layers3 />
              ))}
            <strong className="font-semibold text-(--mint-11) tabular-nums">
              {t.cards.length + t.posts.length}
              {t.partial ? '+' : ''}
            </strong>
            {t.name}
            {!classic && <ChevronDown />}
          </button>
        ))}
      </div>

      {!classic && hasHistory && visit?.previous && (
        <p className="mt-2 text-xs text-(--soft)">
          Published since {dt(visit.previous)} through {dt(visit.start)} · Resources use date added.
        </p>
      )}
      {(classic || selected) && (
        <div className="text-sm text-(--soft) mt-4 grid gap-1">
          {classic && hasHistory && visit?.previous ? (
            <p>
              Published since {dt(visit.previous)} through {dt(visit.start)} · Resources use the
              date added.
            </p>
          ) : (
            classic &&
            !off && (
              <p>
                Welcome. Queue an article in RSS or follow a publisher to personalize this page.
                Return after 30 minutes away to see what’s new.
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
      )}
      {selected && (
        <div className={box + ' mt-4'}>
          <div className="flex items-center gap-3">
            <h2 className={heading}>{selected.name}</h2>
            <button type="button" className={small + ' ml-auto'} onClick={() => select(undefined)}>
              Close list
            </button>
          </div>
          <List
            savedSources={selected.id === 'saved' ? board.articleSources : undefined}
            key={selected.id}
            posts={selected.posts}
            cards={selected.cards}
          />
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
  )
}
