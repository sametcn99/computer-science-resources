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

function clip(value: string, max: number) {
  const chars = Array.from(value.trim())
  return chars.length > max
    ? chars
        .slice(0, max - 1)
        .join('')
        .trimEnd() + '…'
    : chars.join('')
}

function hashtag(value: string) {
  const clean = value.normalize('NFC').replace(/[^\p{L}\p{N}_]/gu, '')
  if (!/[\p{L}\p{N}]/u.test(clean)) return ''
  const name = /^\p{N}+$/u.test(clean) ? 'Source' + clean : clean
  return '#' + Array.from(name).slice(0, 64).join('')
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
})

export function message(post: Post, settings: Pick<Settings, 'silent' | 'previews'>) {
  const url = new URL(post.url)
  if (!['https:', 'http:'].includes(url.protocol) || !post.title.trim())
    throw Error('Invalid article')
  let body = FormattedString.b(FormattedString.link(clip(post.title, 500), post.url))
  const summary = clip(post.summary, 300)
  if (summary) body = body.plain('\n\n').blockquote(summary)

  const topic = post.source.topic.trim()
  const tag = hashtag(topic)
  const publisher =
    hashtag(post.source.name) || hashtag(URL.parse(post.source.url)?.hostname || url.hostname)
  // Leave hashtags outside formatting entities for Telegram's native tag detection.
  let footer = '\n\n' + publisher
  if (tag && tag.toLowerCase() !== publisher.toLowerCase()) footer += ' · ' + tag
  if (post.kind === 'resource') footer += ' · #NewResource'
  const published = Date.parse(post.published ?? '')
  if (Number.isFinite(published)) footer += '\n📅 ' + dateFormat.format(published)

  const more = new URL('https://csbuddy.dev/rss')
  if (topic) more.searchParams.set('topic', topic)
  const { text, entities } = body.plain(footer)
  return {
    text,
    entities,
    disable_notification: settings.silent,
    protect_content: false,
    link_preview_options: settings.previews ? { url: post.url } : { is_disabled: true },
    reply_markup: new InlineKeyboard()
      .url(post.kind === 'resource' ? 'View resource' : 'Read article', post.url)
      .url(
        post.kind === 'resource'
          ? 'All resources'
          : topic === 'Personal Blogs'
            ? 'More blogs'
            : 'More articles',
        post.kind === 'resource' ? post.source.url : more.href
      )
  }
}
