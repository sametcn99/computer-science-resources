import { PostButtons } from './profile/quick-actions'
import { ArrowRight, ChevronRight, Newspaper, Rss } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Mark } from './mark'
import { maxFilterLength, maxSources } from './rss/filters'
import type { PostLink } from './rss/resource-posts'

const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

function Headlines({
  name,
  posts,
  productRelatedFeed
}: {
  name?: string
  posts: PostLink[]
  productRelatedFeed?: boolean
}) {
  const id = name ? 'resource-posts' : 'similar-posts'
  const Icon = name ? Rss : Newspaper
  const sources = new Set(posts.map((post) => post.source.url))
  const params = new URLSearchParams()
  for (const source of sources) params.append('source', source)
  const [limit, setLimit] = useState(6)
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 rounded-[15px] bg-(--slate-2) px-5 max-700:px-4 [border:1px_solid_var(--line)]"
    >
      <div className="flex flex-wrap gap-x-4 gap-y-1 items-center justify-between py-4">
        <h2
          id={id}
          className="flex min-w-0 items-center gap-2 text-[17px]! font-semibold tracking-tight"
        >
          <Icon aria-hidden="true" className="size-[18px]! shrink-0 text-(--accent)" />
          <span className="wrap-anywhere">
            {name ? 'Latest from ' + name : 'Posts from similar resources'}
          </span>
        </h2>
        {sources.size <= maxSources && params.toString().length <= maxFilterLength && (
          <a
            href={'/rss?' + params}
            aria-label={name ? 'View in RSS — ' + name : 'View in RSS — similar resources'}
            className="min-h-8 gap-1 text-[13px] font-medium text-(--accent) hover:underline"
          >
            View in RSS <ArrowRight aria-hidden="true" className="size-[14px]!" />
          </a>
        )}
      </div>
      {productRelatedFeed && (
        <p className="-mt-2 mb-3 text-[13px] leading-5 text-(--soft)">
          Some posts may cover the publisher’s own products.
        </p>
      )}
      <ul className="list-none m-0 p-0">
        {posts.slice(0, limit).map((post) => (
          <li
            key={post.articleId}
            className="flex items-center gap-2 [border-top:1px_solid_var(--line)]"
          >
            <a
              href={'/rss/post/' + post.articleId}
              className="group grid! min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 py-3 hover:text-(--accent)"
            >
              {!name && (
                <span className="col-span-3 flex items-center gap-2 text-xs text-(--soft) wrap-anywhere [&_:is(.brand,.initial)]:size-5! [&_.initial]:text-xs!">
                  <Mark row={post.source} /> {post.source.name}
                </span>
              )}
              <span dir="auto" className="text-[15px] leading-snug font-medium wrap-anywhere">
                {post.title}
              </span>
              <time dateTime={post.published} className="text-xs text-(--soft) whitespace-nowrap">
                {date.format(new Date(post.published))}
              </time>
              <ChevronRight
                aria-hidden="true"
                className="size-4! text-(--soft) group-hover:text-(--accent)"
              />
              {post.summary && (
                <span
                  dir="auto"
                  className="col-span-3 truncate text-[13px] leading-5 text-(--soft)"
                >
                  {post.author && 'By ' + post.author + ' · '}Publisher excerpt · {post.summary}
                </span>
              )}
            </a>
            <PostButtons post={{ ...post, summary: post.summary ?? '' }} showFollow={!name} />
          </li>
        ))}
      </ul>
      {posts.length > limit && (
        <button
          type="button"
          className="mx-auto min-h-10 text-sm text-(--accent) hover:underline"
          onClick={() => setLimit(limit + 6)}
        >
          Show more posts
        </button>
      )}
    </section>
  )
}

export function ResourceArticles({
  name,
  productRelatedFeed,
  own,
  similar
}: {
  name: string
  productRelatedFeed?: boolean
  own: PostLink[]
  similar: PostLink[]
}) {
  // The detail page is cached. Remove expired permalinks on hydration and while it remains open.
  const [now, setNow] = useState(0)
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const current = own.filter((post) => post.expiresAt > now)
  const others = similar.filter((post) => post.expiresAt > now)
  if (!current.length && !others.length) return null
  return (
    <div className="mb-8 grid gap-4 items-start grid-cols-[repeat(auto-fit,minmax(min(100%,390px),1fr))]">
      {current.length > 0 && (
        <Headlines name={name} posts={current} productRelatedFeed={productRelatedFeed} />
      )}
      {others.length > 0 && <Headlines posts={others} />}
    </div>
  )
}
