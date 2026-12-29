'use client'

import { LoaderCircle, Plus, RotateCcw } from 'lucide-react'
import { gridViewClasses, resultsClasses } from './result-classes'
import { useState, type ReactNode } from 'react'
import { PublisherCalendar } from './discovery/calendar'
import { ResourceArticles } from './resource-articles'
import type { PostLink } from './rss/resource-posts'
import { Card } from './library'
import type { Entry, Section } from './shared'
import { getJson } from './load-resource-rows'

export function Related({
  name,
  publisher,
  articles,
  productRelatedFeed,
  children,
  topic,
  category,
  slug,
  initial,
  sections,
  hasMore
}: {
  name: string
  publisher?: string
  productRelatedFeed?: boolean
  articles: { own: PostLink[]; similar: PostLink[] }
  children: ReactNode
  topic: string
  category: string
  slug: string
  initial: Entry[]
  sections: Section[]
  hasMore: boolean
}) {
  const [free, setFree] = useState(false)
  const [posts, setPosts] = useState(articles.similar)
  const [rows, setRows] = useState(initial)
  const [more, setMore] = useState(hasMore)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const loading = status === 'loading'
  const Icon = loading ? LoaderCircle : status === 'error' ? RotateCcw : Plus
  async function load() {
    setStatus('loading')
    try {
      const params = new URLSearchParams({ slug, page: String(rows.length / 6 + 1) })
      const next = await getJson<{ rows: Entry[]; more: boolean; posts: PostLink[] }>(
        '/related.json?' + params
      )
      if (next.posts?.length) {
        const seen = new Set(posts.map((post) => post.articleId))
        setPosts(
          [...posts, ...next.posts.filter((post) => !seen.has(post.articleId))].sort((a, b) =>
            b.published.localeCompare(a.published)
          )
        )
      }
      setRows([...rows, ...next.rows])
      setMore(next.more)
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }
  return (
    <>
      {(articles.own.length > 0 || posts.length > 0) && (
        <ResourceArticles
          name={name}
          productRelatedFeed={productRelatedFeed}
          own={articles.own}
          similar={posts}
        />
      )}
      {(articles.own[0] || publisher) && (
        <PublisherCalendar publisher={articles.own[0]?.source.url ?? publisher!} />
      )}
      {rows.length > 0 && (
        <section aria-labelledby="similar">
          {children}
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-(--soft)">
            <span>Alternatives from other sites</span>
            <button
              type="button"
              aria-pressed={free}
              className="rounded-lg min-h-9 px-3 border border-solid border-(--line) aria-pressed:text-(--accent) aria-pressed:bg-(--mint-3) hover:bg-(--slate-3)"
              onClick={() => setFree(!free)}
            >
              Free only
            </button>
          </div>
          {free && !rows.some((r) => r.price === 'free') && (
            <p role="status" className="text-sm text-(--soft)">
              No free options in these results.
              {more ? ' Load more to check other alternatives.' : ''}
            </p>
          )}
          <ul className={`${resultsClasses} ${gridViewClasses}`}>
            {rows
              .filter((r) => !free || r.price === 'free')
              .map((row) => (
                <Card
                  related
                  reason={
                    row.category === category
                      ? row.topic === topic
                        ? 'Same topic'
                        : 'Same category'
                      : undefined
                  }
                  row={row}
                  section={sections.find((s) => s.id === row.category)!}
                  key={row.url}
                />
              ))}
          </ul>
          {more && (
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-busy={loading}
              className="mx-auto mt-[26px] min-h-[40px] w-[240px] max-w-full max-480:w-full gap-[8px] px-[14px] rounded-[8px]
            [border:1px_solid_var(--slate-6)] bg-(--slate-3) text-(--slate-12) text-[13px] font-[550]
            enabled:hover:bg-(--slate-4) enabled:active:bg-(--slate-5)
            motion-safe:transition-colors disabled:cursor-wait [&_svg]:shrink-0"
            >
              <Icon
                aria-hidden="true"
                className={loading ? 'motion-safe:animate-spin' : undefined}
              />
              {loading ? 'Loading…' : status === 'error' ? 'Retry' : 'Load more similar resources'}
            </button>
          )}
        </section>
      )}
    </>
  )
}
