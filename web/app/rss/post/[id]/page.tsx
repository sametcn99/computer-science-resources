import { cache } from 'react'
import { isPractice, searchGuide } from '../../../../../shared/rss/search-pages'
import { runtime } from '../../../../../shared/runtime/database'
import { topicLabel } from '../../../../../shared/rss/posts'
import { Invite } from '../../../discord-preview'
import { discordInvite } from '../../../../../shared/discord-bot'
import { PostContext } from '../../post-context'
import { ArrowLeft, ArrowRight, Rss, Send, Library, Newspaper } from 'lucide-react'
import { notFound } from 'next/navigation'
import { article, publisherPosts, relatedPosts, learningResources } from '../../article'
import { articleActivity } from '../../metrics'
import { Actions } from '../../article-actions'
import { metadataFor, schemaPage } from '../../../seo'
import { Shell } from '../../../library'
import { Mark } from '../../../mark'
import { all, sections } from '../../../catalog'
import { catalogDatabase } from '../../../search-db/catalog'
import { origin, resourcePath } from '../../../shared'
import moves from '../../../../../data/resource-moves.json'
import { current } from '../../../../../shared/rss/publication'
import { publicChannel } from '../../../../../shared/telegram-channel'
import { normalize } from '../../../../../shared/search'
import type { Post } from '../../../../../shared/rss/posts'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }> }
const catalog = new Map(all.map((row) => [row.url, row]))
const detail = cache((id: string) => {
  const db = runtime()
  if (!db) notFound()
  return db.transaction(() => {
    const post = article(id)
    if (!post) notFound()
    const guide = searchGuide(db, id)
    const matches = guide?.resources.flatMap((url) => catalog.get(url) ?? []) ?? []
    const indexable = matches.length >= 2 && !post.webOnly && !!post.summary
    const path = '/rss/post/' + id
    const title = post.title + ' — ' + post.source.name + ' | CSBuddy'
    const description = (!post.webOnly && post.summary) || post.source.name
    return { post, path, title, description, matches, guide, indexable }
  })()
})

export async function generateMetadata({ params }: Props) {
  const { post, path, title, description, indexable } = detail((await params).id)
  const metadata = metadataFor({
    path: '/rss',
    canonical: path,
    title,
    description,
    noindex: !indexable
  })
  if (indexable)
    metadata.robots = {
      index: true,
      follow: true,
      googleBot: { unavailable_after: new Date(post.expiresAt!).toISOString() }
    }
  return metadata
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
  return learningResources(db, match, post)
}
// Article links may outlive a catalog move. Match the credited source, never
// another publisher or course sharing the same hostname.
const resourceLinks = new Map(all.map((row) => [row.url, resourcePath(row)]))
for (const { previous, current } of moves) {
  const path = resourceLinks.get(current)
  if (path && !resourceLinks.has(previous)) resourceLinks.set(previous, path)
}

export default async function Page({ params }: Props) {
  const { post, path, title, description, matches, guide, indexable } = detail((await params).id)
  const more = publisherPosts(post)
  const stories = relatedPosts(post)
  const resources = indexable ? matches : await related(post)
  const practice = resources.filter(isPractice)
  const groups = [
    { name: 'Learn this topic', items: resources.filter((row) => !practice.includes(row)) },
    { name: 'Practice this topic', items: practice }
  ]
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'RSS Feed', path: '/rss' },
    {
      name: topicLabel(post.source),
      path: '/rss?topic=' + encodeURIComponent(topicLabel(post.source))
    },
    { name: post.title, path }
  ]
  const schema = {
    ...schemaPage('/rss', path, title, description, crumbs),
    '@type': 'WebPage',
    expires: new Date(post.expiresAt!).toISOString(),
    mainEntity: {
      '@type': 'Article',
      url: post.publisherUrl ?? post.url,
      headline: post.title,
      datePublished: post.published,
      publisher: { '@type': 'Organization', name: post.source.name, url: post.source.url },
      author: post.author ? { '@type': 'Person', name: post.author } : undefined
    },
    relatedLink: resources.map((row) => origin + resourcePath(row))
  }
  const telegram = publicChannel(origin)
  return (
    <Shell
      collection={{ base: '/rss' }}
      sections={sections}
      total={all.length}
      rssCount={current().count}
    >
      <div className="mx-auto max-w-[1140px] wrap-anywhere @container">
        {indexable && (
          <script
            type="application/ld+json"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Escape publisher data in the script context.
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
          />
        )}
        <nav
          aria-label="Article navigation"
          className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-(--soft)"
        >
          {crumbs.slice(0, -1).map((crumb, i) => (
            <a key={crumb.path} href={crumb.path} className="gap-2 hover:text-(--accent)">
              {i === 0 ? <ArrowLeft aria-hidden="true" /> : <span aria-hidden="true">/</span>}
              {crumb.name}
            </a>
          ))}
          <span aria-current="page" className="sr-only">
            {post.title}
          </span>
        </nav>
        <div
          className={
            more.length
              ? 'mt-8 grid items-start gap-10 @min-[830px]:grid-cols-[minmax(0,1fr)_minmax(270px,30%)]'
              : 'mt-8'
          }
        >
          <article className="max-w-[800px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={'/rss?source=' + encodeURIComponent(post.source.url)}
                className="gap-3 text-[15px] font-semibold hover:text-(--accent)"
              >
                <Mark row={post.source} />
                <span>
                  {post.source.name}
                  <span className="block text-[12px] font-normal text-(--soft)">
                    {new URL(post.url).hostname}
                  </span>
                </span>
              </a>
              <Published post={post} />
              <PostContext post={post} />
            </div>
            <h1 className="mt-6! mb-5! text-[clamp(26px,4.7cqw,44px)]! leading-[1.15]! tracking-[-0.035em]! text-balance">
              {post.title}
            </h1>
            {post.author && <p className="mb-3! text-sm text-(--soft)">By {post.author}</p>}
            {post.summary && (
              <p className="max-w-[68ch] text-[clamp(16px,2cqw,18px)] leading-[1.7] text-(--slate-12) opacity-85">
                <span className="text-(--mint-11) font-medium">Publisher excerpt · </span>
                {post.summary}
              </p>
            )}
            {guide && indexable && (
              <nav
                aria-label="Related concepts"
                className="mt-5 flex flex-wrap gap-2 items-center text-[13px]"
              >
                <span className="text-(--soft) mr-1">Related concepts</span>
                {guide.concepts.map((name) => (
                  <a
                    key={name}
                    href={'/resources?q=' + encodeURIComponent(name)}
                    className="rounded-full px-3 py-1.5 bg-(--mint-3) text-(--mint-11) hover:bg-(--mint-5)"
                  >
                    {name}
                  </a>
                ))}
              </nav>
            )}
            <a className="mt-4 text-sm text-(--soft) hover:underline" href="/copyright">
              Request a correction or removal
            </a>
            <div className="mt-7 pt-5 [border-top:1px_solid_var(--line)]">
              <Actions
                key={post.articleId}
                post={post}
                resourceHref={resourceLinks.get(post.source.url)}
                initialActivity={articleActivity(post.articleId!)}
              />
            </div>
          </article>
          {more.length > 0 && (
            <aside className="rounded-2xl [border:1px_solid_var(--line)] bg-(--slate-2) px-5 py-5">
              <h2 className="text-[17px] leading-snug font-semibold">
                More from {post.source.name}
              </h2>
              {more.map((item) => (
                <a
                  key={item.articleId}
                  href={'/rss/post/' + item.articleId}
                  className="flex-col items-start! gap-1 py-3 [border-bottom:1px_solid_var(--line)] hover:text-(--accent)"
                >
                  <span className="font-medium leading-snug">{item.title}</span>
                  <Published post={item} />
                </a>
              ))}
              <a
                className="mt-4 gap-2 text-[13px] font-medium text-(--accent) hover:underline"
                href={'/rss?source=' + encodeURIComponent(post.source.url)}
              >
                View all articles <ArrowRight />
              </a>
            </aside>
          )}
        </div>
        {stories.length > 0 && (
          <section className="mt-10">
            <h2 className="flex items-center gap-3 text-[21px] tracking-tight font-semibold">
              <Newspaper className="text-(--accent)" />
              Further reading from other publishers
            </h2>
            <div className="mt-4 grid gap-3 @min-[625px]:grid-cols-2">
              {stories.map((item) => (
                <a
                  key={item.articleId}
                  href={'/rss/post/' + item.articleId}
                  className="group block! rounded-xl [border:1px_solid_var(--line)] p-5 hover:bg-(--slate-2) hover:border-(--slate-8) transition-colors"
                >
                  <span className="flex items-center gap-3 text-[13px] font-medium">
                    <Mark row={item.source} />
                    {item.source.name}
                    <span className="ml-auto">
                      <Published post={item} />
                    </span>
                  </span>
                  <h3 className="mt-4! text-[17px] font-semibold leading-snug tracking-tight group-hover:text-(--accent)">
                    {item.title}
                  </h3>
                  {!item.webOnly && item.summary && (
                    <p className="mt-2! text-(--soft) line-clamp-2">
                      Publisher excerpt · {item.summary}
                    </p>
                  )}
                </a>
              ))}
            </div>
          </section>
        )}
        {groups.map(
          ({ name, items }) =>
            items.length > 0 && (
              <section key={name} className="mt-10">
                <h2 className="flex gap-3 items-center text-[21px] tracking-tight font-semibold">
                  <Library className="text-(--accent)" />
                  {name}
                </h2>
                <div className="mt-4 grid gap-3 @min-[625px]:grid-cols-2 @min-[940px]:grid-cols-3">
                  {items.map((item) => (
                    <a
                      key={item.url}
                      href={resourcePath(item)}
                      className="gap-3 p-4 [border:1px_solid_var(--line)] rounded-xl hover:bg-(--slate-2) hover:text-(--accent)"
                    >
                      <Mark row={item} />
                      <span className="font-medium">
                        {item.name}
                        <small className="block text-(--soft) font-normal">{item.topic}</small>
                        <span className="block mt-2 text-[13px] font-normal text-(--soft)">
                          {item.exercise || item.description}
                        </span>
                      </span>
                      <ArrowRight className="ml-auto text-(--soft)" />
                    </a>
                  ))}
                </div>
                <a
                  className="mt-4 text-(--accent) gap-2 hover:underline w-fit"
                  href={'/resources?q=' + encodeURIComponent(items[0].topic)}
                >
                  Explore {items[0].topic} resources <ArrowRight />
                </a>
              </section>
            )
        )}
        <div className="mt-10 flex gap-6 flex-wrap pt-6 [border-top:1px_solid_var(--line)] text-(--soft)">
          <a className="gap-2 hover:text-(--accent)" href="/rss">
            <Rss />
            Open RSS Feed
          </a>
          {telegram && (
            <a className="gap-2 hover:text-(--accent)" href={'https://t.me/' + telegram}>
              <Send />
              Follow on Telegram
            </a>
          )}
          <Invite url={discordInvite()} />
        </div>
      </div>
    </Shell>
  )
}

function Published({ post }: { post: Post }) {
  return (
    post.published && (
      <time className="text-[12px] text-(--soft) whitespace-nowrap" dateTime={post.published}>
        {new Date(post.published).toLocaleDateString('en-US', {
          dateStyle: 'medium',
          timeZone: 'UTC'
        })}
      </time>
    )
  )
}
