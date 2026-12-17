'use client'
import { PostButtons } from '../profile/quick-actions'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChartNoAxesColumn, TrendingUp } from 'lucide-react'
import { activity, type Post } from '../../../shared/rss/posts'
import { report } from './events'
import { ArticleDetails } from './article-actions'
import { referralUrl } from '../shared'
import { Mark } from '../mark'

type Period = '24h' | '7d'
type Ranking = { period: Period; posts: Post[] }

function Headline({ post }: { post: Post }) {
  return (
    <a
      href={referralUrl(post.publisherUrl ?? post.url, 'homepage', 'most_read')}
      target="_blank"
      rel="noopener"
      className="inline! wrap-anywhere hover:text-(--accent) motion-safe:transition-colors"
      onClick={() => report(post, 'homepage')}
      onAuxClick={(event) => {
        if (event.button === 1) report(post, 'homepage')
      }}
    >
      {post.title}
      <span className="whitespace-nowrap">
        &nbsp;
        <ArrowUpRight
          aria-hidden="true"
          className="inline align-middle size-[.9em]! text-(--soft)"
        />
      </span>
    </a>
  )
}

function Opens({ post }: { post: Post }) {
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums wrap-anywhere">
      <ChartNoAxesColumn aria-hidden="true" className="size-[15px]! stroke-[2.5]!" />
      {activity(post)}
    </span>
  )
}

export function MostRead() {
  const [period, setPeriod] = useState<Period>('7d')
  const [ranking, setRanking] = useState<Ranking>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/rss/most-read.json?window=' + period, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error()
        return response.json()
      })
      .then(({ rows }: { rows: Post[] }) => {
        if (!controller.signal.aborted)
          setRanking({
            period,
            posts: rows.filter((p) => p.articleId && (p.expiresAt ?? 0) > Date.now()).slice(0, 5)
          })
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [period])
  useEffect(() => {
    const timer = setInterval(
      () =>
        setRanking(
          (current) =>
            current && {
              ...current,
              posts: current.posts.filter((p) => (p.expiresAt ?? 0) > Date.now())
            }
        ),
      60000
    )
    return () => clearInterval(timer)
  }, [])
  if (!ranking || (ranking.period === '7d' && !ranking.posts.length && period === '7d')) return null
  const [lead, ...others] = ranking.posts
  const busy = ranking.period !== period && !error
  return (
    <section
      className="py-[clamp(36px,5cqw,68px)] [border-top:1px_solid_var(--line)]"
      aria-labelledby="most-read"
    >
      <div className="flex items-center flex-wrap justify-between gap-4 mb-6">
        <h2
          id="most-read"
          className="flex items-center gap-3 text-[clamp(29px,3.6cqw,46px)]! leading-tight tracking-[-.045em] font-[640]"
        >
          <TrendingUp aria-hidden="true" className="size-[.95em]! text-(--accent)" />
          Most Opened
        </h2>
        <fieldset
          aria-label="Most read period"
          className="m-0 flex gap-1 rounded-xl bg-(--slate-2) [border:1px_solid_var(--slate-6)] p-1 @max-[408px]:w-full"
        >
          {(['24h', '7d'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => {
                setError(false)
                setPeriod(value)
              }}
              className="flex-1 whitespace-nowrap min-h-[36px] px-4 text-[13px] font-medium rounded-lg text-(--soft) hover:text-(--slate-12) aria-pressed:bg-(--mint-4) aria-pressed:text-(--mint-11) motion-safe:transition-colors"
            >
              {value === '7d' ? 'Last 7 days' : 'Last 24 hours'}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="relative" aria-live="polite" aria-busy={busy}>
        {busy && (
          <span className="absolute top-5 inset-x-0 text-center text-(--soft)">
            Loading rankings…
          </span>
        )}
        <div className={busy ? 'invisible' : ''}>
          {error ? (
            <p className="text-(--soft)">
              Rankings are temporarily unavailable. Try the other time period.
            </p>
          ) : !lead ? (
            <p className="text-(--soft)">No articles opened in the last 24 hours.</p>
          ) : (
            <ol
              className={`grid list-none m-0 p-0 gap-x-[clamp(24px,4cqw,56px)] ${others.length >= 3 ? '@min-[825px]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] @min-[825px]:[&>li:first-child]:row-span-4' : ''}`}
            >
              <li
                key={lead.articleId}
                className="isolate relative min-w-0 overflow-hidden rounded-[20px] [border:1px_solid_var(--mint-6)] [background:linear-gradient(135deg,var(--mint-2),var(--slate-2)_80%)] p-[clamp(20px,3cqw,38px)] flex flex-col items-start"
              >
                <svg
                  className="absolute -z-1 top-0 right-0 w-[60%] max-w-[310px] h-auto text-(--mint-8) opacity-35"
                  viewBox="0 0 300 130"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    stroke="currentColor"
                    d={Array.from(
                      { length: 16 },
                      (_, i) =>
                        `M${i * 9} -5 C135 ${105 - i * 6} 178 ${-65 + i * 4} 305 ${121 - i * 6}`
                    ).join(' ')}
                  />
                </svg>
                <div className="flex flex-wrap items-center gap-4 text-(--mint-11) text-[13px] font-medium mb-7">
                  <span className="text-[clamp(30px,4cqw,48px)] font-[650] tracking-[-.06em] leading-none">
                    01
                  </span>
                  <Opens post={lead} />
                </div>
                <div className="flex items-center gap-3 max-w-full text-[13px] font-medium wrap-anywhere">
                  <Mark row={lead.source} />
                  <div>
                    {lead.source.name}
                    <span className="block text-(--soft) font-normal text-[12px]">
                      {lead.source.topic}
                    </span>
                  </div>
                </div>
                <h3 className="mt-4! max-w-[min(100%,40ch)] text-[clamp(22px,2.55cqw,33px)] font-[620] leading-[1.22] tracking-[-.035em] text-balance">
                  <Headline post={lead} />
                </h3>
                {lead.summary && (
                  <p className="mt-3! max-w-[64ch] text-[14px] leading-relaxed text-(--soft) line-clamp-3 wrap-anywhere">
                    Publisher excerpt · {lead.summary}
                  </p>
                )}
                <div className="mt-auto pt-6 flex gap-2 items-center">
                  <ArticleDetails post={lead} />
                  <PostButtons post={lead} />
                </div>
              </li>
              {others.map((post, i) => (
                <li
                  key={post.articleId}
                  className="grid grid-cols-[auto_minmax(0,1fr)] @min-[510px]:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-[clamp(12px,1.7cqw,24px)] gap-y-3 py-5 [border-bottom:1px_solid_var(--line)] last:border-b-0"
                >
                  <span className="text-(--slate-11) font-medium text-[20px] tracking-[-.04em] tabular-nums self-start leading-tight">
                    0{i + 2}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[clamp(15px,1.55cqw,18px)] tracking-[-.015em] font-semibold leading-snug">
                      <Headline post={post} />
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-(--soft) items-center">
                      <span className="wrap-anywhere">{post.source.name}</span>
                      <Opens post={post} />
                      <PostButtons post={post} />
                    </div>
                  </div>
                  <div className="col-start-2 @min-[510px]:col-start-3 justify-self-start">
                    <ArticleDetails post={post} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      <a
        className="mt-5 text-(--accent) font-semibold w-fit gap-2 hover:underline underline-offset-4"
        href={'/rss?view=most-read&window=' + period}
      >
        View all most read articles <ArrowRight aria-hidden="true" />
      </a>
    </section>
  )
}
