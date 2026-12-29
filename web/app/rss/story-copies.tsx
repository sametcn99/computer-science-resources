import { ArrowUpRight, Bookmark, Mail, MailOpen } from 'lucide-react'
import { reasons } from '../../../shared/rss/stories'
import { QueueButton, ReadingLink } from '../profile/queue'
import { ArticleDetails, Share } from './article-actions'
import { useReader } from './state'
import type { Copy } from './story-view'

export function StoryCopies({ copies, now }: { copies: Copy[]; now: number }) {
  const { mark, save, read, saved } = useReader()
  const visible = copies.filter(({ post }) => !post.expiresAt || post.expiresAt > now)
  if (!visible.length) return null
  return (
    <details className="relative z-1 col-span-full min-w-0 rounded-xl bg-(--slate-3) mt-2 text-sm">
      <summary className="py-2.5 px-3 cursor-pointer text-(--mint-11) wrap-anywhere">
        Also published by {visible[0].post.source.name}
        {visible.length > 1 ? ' +' + (visible.length - 1) : ''}
      </summary>
      {visible.map(({ post, reason }) => {
        const seen = read.includes(post.url)
        const marked = saved.some((p) => p.url === post.url)
        return (
          <div
            key={post.url}
            data-command-target=""
            data-copy-url={post.url}
            className="[border-top:1px_solid_var(--slate-6)] p-3 grid gap-1 wrap-anywhere"
          >
            <span className="text-xs text-(--soft)">
              {post.source.name} · {post.published?.slice(0, 10)} · {reasons[reason]}
            </span>
            <ReadingLink item={post} className="font-medium gap-2 hover:text-(--mint-11)">
              {post.title}
              <ArrowUpRight />
            </ReadingLink>
            <div className="flex flex-wrap items-center gap-1 text-(--soft) [&_button]:size-9 [&_button:hover]:text-(--mint-11) [&_button[aria-pressed=true]]:text-(--mint-11)">
              <button
                type="button"
                className="bookmark"
                aria-label={'Save copy from ' + post.source.name}
                aria-pressed={marked}
                onClick={() => save(post)}
              >
                <Bookmark fill={marked ? 'currentColor' : 'none'} />
              </button>
              <QueueButton post={post} />
              <button
                type="button"
                className="rss-toggle"
                aria-label={(seen ? 'Mark as unread' : 'Mark as read') + ' — ' + post.source.name}
                onClick={() => mark([post.url], !seen, true)}
              >
                {seen ? <MailOpen /> : <Mail />}
              </button>
              {post.articleId && (
                <>
                  <Share post={post} compact />
                  <ArticleDetails post={post} />
                </>
              )}
            </div>
          </div>
        )
      })}
    </details>
  )
}
