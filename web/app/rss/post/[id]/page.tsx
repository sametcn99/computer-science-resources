import { notFound } from 'next/navigation'
import { article, publisherPosts } from '../../article'
import { Actions } from '../../article-actions'
import { metadataFor } from '../../../seo'
import { Shell } from '../../../library'
import { Mark } from '../../../mark'
import { all, sections } from '../../../catalog'
import { catalogDatabase } from '../../../search-db/catalog'
import { origin, type Entry } from '../../../shared'
import { current } from '../../../../../shared/rss/publication'
import { publicChannel } from '../../../../../shared/telegram-channel'
import { normalize } from '../../../../../shared/search'
import type { Post } from '../../../../../shared/rss/posts'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props) {
  const { id } = await params
  const post = article(id)
  if (!post) notFound()
  return metadataFor({
    path: '/rss',
    canonical: '/rss/post/' + id,
    title: post.title + ' — ' + post.source.name + ' | CSBuddy',
    description: post.summary || post.source.name,
    noindex: true
  })
}

async function related(post: Post) {
  const ignore = new Set(
    'this that with from what your into have they their when about more using guide introduction best first some learn engineering publications personal blogs articles technical research news'.split(
      ' '
    )
  )
  const terms = [
    ...new Set(
      normalize(post.title + ' ' + post.source.topic)
        .split(' ')
        .filter((w) => w.length >= 4 && !ignore.has(w))
    )
  ].slice(0, 12)
  if (!terms.length) return []
  const db = await catalogDatabase()
  const match = '{title subject}:(' + terms.map((w) => '"' + w + '"').join(' OR ') + ')'
  const rows = db
    .query<{ payload: string }, [string, string, string]>(`
 SELECT items.payload FROM terms JOIN items ON items.id=terms.rowid WHERE terms MATCH ? AND items.url NOT IN (?,?)
 ORDER BY bm25(terms,5,2),items.id LIMIT 30`)
    .all(match, post.url, post.source.url)
  const resources = new Map<string, Entry>()
  for (const { payload } of rows) {
    const item: Entry = JSON.parse(payload)
    if (!resources.has(item.url)) resources.set(item.url, item)
    if (resources.size === 6) break
  }
  return [...resources.values()]
}
export default async function Page({ params }: Props) {
  const post = article((await params).id)
  if (!post) notFound()
  const more = publisherPosts(post)
  const resources = await related(post)
  const telegram = publicChannel(origin)
  return (
    <Shell
      collection={{ base: '/rss' }}
      sections={sections}
      total={all.length}
      rssCount={current().count}
    >
      <article className="mx-auto max-w-3xl py-4 wrap-anywhere">
        <a href="/rss" className="text-sm text-(--soft) hover:underline">
          ← Back to RSS
        </a>
        <div className="mt-10 mb-3 text-xs font-semibold tracking-widest uppercase text-(--accent)">
          {post.source.topic}
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
          {post.title}
        </h1>
        <div className="my-6 flex flex-wrap items-center gap-3 text-sm text-(--soft)">
          <Mark row={post.source} />
          <strong>{post.source.name}</strong>
          <time dateTime={post.published!}>
            {new Date(post.published!).toLocaleDateString('en-US', {
              dateStyle: 'medium',
              timeZone: 'UTC'
            })}
          </time>
          {new URL(post.url).hostname}
        </div>
        {post.summary && <p className="mb-6 text-lg leading-relaxed">{post.summary}</p>}
        <Actions post={post} />
        {more.length > 0 && (
          <section className="mt-10 border-t border-(--line) pt-7">
            <h2 className="mb-4 text-xl font-semibold">More from {post.source.name}</h2>
            {more.map((item) => (
              <a
                key={item.articleId}
                href={'/rss/post/' + item.articleId}
                className="py-2 hover:underline"
              >
                {item.title}
              </a>
            ))}
            <a
              className="mt-4 text-sm text-(--accent)"
              href={'/rss?source=' + encodeURIComponent(post.source.url)}
            >
              View all articles from {post.source.name} →
            </a>
          </section>
        )}
        {resources.length > 0 && (
          <section className="mt-10 border-t border-(--line) pt-7">
            <h2 className="mb-4 text-xl font-semibold">Related learning resources</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {resources.map((item) => (
                <a
                  className="gap-3 p-4 rounded-xl border border-(--line) hover:bg-(--slate-3)"
                  key={item.url}
                  href={'/resource/' + (item.canonicalSlug ?? item.slug)}
                >
                  <Mark row={item} />
                  <span>
                    {item.name}
                    <small className="block text-(--soft)">{item.topic}</small>
                  </span>
                </a>
              ))}
            </div>
            <a
              className="mt-4 text-sm text-(--accent)"
              href={'/resources?q=' + encodeURIComponent(resources[0].topic)}
            >
              Explore {resources[0].topic} resources →
            </a>
          </section>
        )}
        <section className="mt-10 border-t border-(--line) pt-7">
          <h2 className="text-xl font-semibold">Discover more articles on CSBuddy</h2>
          <div className="flex flex-wrap gap-5 mt-4 text-sm text-(--accent)">
            <a href="/rss">Open RSS Feed →</a>
            {telegram && <a href={'https://t.me/' + telegram}>Follow on Telegram ↗</a>}
          </div>
        </section>
      </article>
    </Shell>
  )
}
