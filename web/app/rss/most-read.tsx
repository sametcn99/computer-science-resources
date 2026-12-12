'use client'
import { useEffect, useState } from 'react'
import type { Post } from '../../../shared/rss/posts'
import { report } from './article-actions'
import { referralUrl } from '../shared'
export function MostRead() {
  const [posts, setPosts] = useState<Post[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/rss/most-read.json?window=7d', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => setPosts(data.rows.slice(0, 5)))
      .catch(() => {})
    const timer = setInterval(
      () => setPosts((current) => current.filter((p) => (p.expiresAt ?? 0) > Date.now())),
      60000
    )
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [])
  if (!posts.length) return null
  return (
    <section
      className="my-10 rounded-2xl border border-(--line) bg-(--slate-2) p-5 sm:p-8"
      aria-labelledby="most-read"
    >
      <div className="flex items-center justify-between">
        <h2 id="most-read" className="text-2xl font-semibold tracking-tight">
          Most Read
        </h2>
        <span className="text-sm text-(--soft)">Last 7 days</span>
      </div>
      <ol className="my-4 divide-y divide-(--line)">
        {posts.map((post, i) => (
          <li key={post.articleId} className="flex items-baseline gap-3 py-4">
            <span className="font-mono text-sm text-(--soft)">0{i + 1}</span>
            <div className="min-w-0 grow">
              <a
                href={referralUrl(post.publisherUrl ?? post.url, 'homepage', 'most_read')}
                target="_blank"
                rel="noopener"
                className="font-semibold wrap-anywhere hover:underline"
                onClick={() => report(post, 'homepage')}
                onAuxClick={(e) => {
                  if (e.button === 1) report(post, 'homepage')
                }}
              >
                {post.title} ↗
              </a>
              <p className="mt-1 text-xs text-(--soft)">
                {post.source.name} · {post.source.topic} · {post.opens}{' '}
                {post.opens === 1 ? 'open' : 'opens'}
              </p>
            </div>
            <a
              className="text-sm hover:underline"
              aria-label={'Details for ' + post.title}
              href={'/rss/post/' + post.articleId}
            >
              Details
            </a>
          </li>
        ))}
      </ol>
      <a className="font-semibold text-sm hover:underline" href="/rss?view=most-read&window=7d">
        View all most read articles →
      </a>
    </section>
  )
}
