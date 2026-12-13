import { referralUrl, webOrigin } from '../shared/rss/links'
import type { Post } from '../shared/rss/posts'
import { FormattedString } from '@grammyjs/parse-mode'
import { InlineKeyboard } from 'grammy'
import type { Settings } from './config'

export const sample: Post = {
  title: 'CSBuddy Telegram publisher test',
  url: 'https://csbuddy.dev/rss',
  source: { name: 'CSBuddy', url: 'https://csbuddy.dev', topic: 'Computer Science' },
  summary: 'This is a test of the official CSBuddy RSS channel.',
  published: '2026-12-12T09:00:00Z'
}

export function clip(value: string, max: number) {
  const chars = Array.from(value.trim())
  return chars.length > max
    ? chars
        .slice(0, max - 1)
        .join('')
        .trimEnd() + '…'
    : chars.join('')
}

export function hashtag(value: string) {
  const clean = value.normalize('NFC').replace(/[^\p{L}\p{N}_]/gu, '')
  if (!/[\p{L}\p{N}]/u.test(clean)) return ''
  const name = /^\p{N}+$/u.test(clean) ? 'Source' + clean : clean
  return '#' + Array.from(name).slice(0, 64).join('')
}

export function publisherTag(name: string, url: string) {
  return hashtag(name) || hashtag(new URL(url).hostname)
}
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
})

export function resourceSummary(count: number, latest: number, silent: boolean) {
  const { text, entities } = FormattedString.b(
    count.toLocaleString('en-US') + ' new resources added to CSBuddy.'
  ).plain('\n\n#CSBuddy · #NewResource\n📅 ' + dateFormat.format(latest))
  return {
    text,
    entities,
    disable_notification: silent,
    protect_content: false,
    link_preview_options: { is_disabled: true },
    reply_markup: new InlineKeyboard()
      .url('All resources', webOrigin + '/resources')
      .url('RSS Feed', webOrigin + '/rss')
  }
}

export function article(post: Post, category?: string) {
  const url = new URL(post.url)
  if (!['https:', 'http:'].includes(url.protocol) || !post.title.trim())
    throw Error('Invalid article')
  const id = post.kind ? undefined : post.articleId
  const title = id ? referralUrl(post.publisherUrl ?? post.url, 'telegram', 'title') : post.url
  const read = id ? webOrigin + '/go/' + id + '?via=telegram' : post.url
  const details = id
    ? webOrigin +
      '/rss/post/' +
      id +
      '?utm_source=telegram&utm_medium=social&utm_campaign=csbuddy_feed&utm_content=details'
    : undefined
  const topic = post.source.topic.trim()
  const tag = hashtag(topic)
  const publisher = publisherTag(post.source.name, URL.parse(post.source.url)?.href ?? url.href)
  // Leave hashtags outside formatting entities for Telegram's native tag detection.
  let footer = publisher
  if (tag && tag.toLowerCase() !== publisher.toLowerCase()) footer += ' · ' + tag
  if (category && ![tag, publisher].some((t) => t.toLowerCase() === category.toLowerCase()))
    footer += ' · ' + category
  if (post.kind === 'resource') footer += ' · #NewResource'
  const published = Date.parse(post.published ?? '')
  const date = Number.isFinite(published) ? '📅 ' + dateFormat.format(published) : ''
  const more = new URL('/rss', webOrigin)
  if (topic) more.searchParams.set('topic', topic)
  return {
    title: clip(post.title, 500),
    href: title,
    summary: clip(
      [post.author && 'By ' + post.author, post.summary].filter(Boolean).join(' · '),
      300
    ),
    read,
    details,
    tags: footer,
    date,
    more: more.href,
    topic
  }
}

export function message(
  post: Post,
  settings: Pick<Settings, 'silent' | 'previews'>,
  category?: string
) {
  const { title, href, summary, read, details, tags, date, more, topic } = article(post, category)
  const buttons = new InlineKeyboard().url(
    post.kind === 'resource' ? 'View resource' : 'Read article',
    read
  )
  if (details) buttons.url('Details', details).row()
  let body = FormattedString.b(FormattedString.link(title, href))
  if (summary) body = body.plain('\n\n').blockquote(summary)
  const footer = '\n\n' + tags + (date ? '\n' + date : '')
  const { text, entities } = body.plain(footer)
  return {
    text,
    entities,
    disable_notification: settings.silent,
    protect_content: false,
    link_preview_options: settings.previews ? { url: href } : { is_disabled: true },
    reply_markup: buttons.url(
      post.kind === 'resource'
        ? 'All resources'
        : topic === 'Personal Blogs'
          ? 'More blogs'
          : 'More articles',
      post.kind === 'resource' ? post.source.url : more
    )
  }
}
