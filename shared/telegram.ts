import type { Post } from './rss/posts'
export const telegramLayouts = ['Headlines', 'Summaries', 'Custom JSON'] as const
export const telegramDefaults = {
  layout: 'Headlines' as (typeof telegramLayouts)[number],
  thread: '',
  silent: false,
  protect: false,
  previews: false,
  button: true
}
export type TelegramSettings = typeof telegramDefaults
export const validThread = (value: string) =>
  value === '' || (/^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647)

export function telegramTarget(chat: string, thread?: string) {
  return { chat_id: chat, message_thread_id: thread ? Number(thread) : undefined }
}

export function telegramPost(name: string, posts: Post[], settings: TelegramSettings) {
  const entities: { type: string; offset: number; length: number; url?: string }[] = []
  let text = ''
  // Telegram measures both offsets and lengths in UTF-16 code units.
  function append(value: string, type: string, url?: string) {
    if (value) entities.push({ type, offset: text.length, length: value.length, url })
    text += value
  }
  const multiple = posts.length > 1
  if (multiple) append(name.trim() || 'CSBuddy', 'bold')
  for (const [i, post] of posts.entries()) {
    if (multiple) text += '\n\n' + (i + 1) + '. '
    append(post.title.trim() || post.url, 'text_link', post.url)
    if (post.source.name) {
      text += '\n'
      append([post.source.name, post.author].filter(Boolean).join(' · '), 'italic')
    }
    if (post.opens) text += ' · ' + post.opens + (post.opens === 1 ? ' open' : ' opens')
    const summary = post.summary.trim()
    if (settings.layout === 'Summaries' && summary) {
      const chars = Array.from(summary)
      text += '\n' + (chars.length > 240 ? chars.slice(0, 239).join('').trimEnd() + '…' : summary)
    }
  }
  return {
    text,
    entities,
    disable_notification: settings.silent,
    protect_content: settings.protect,
    link_preview_options: settings.previews ? { url: posts[0].url } : { is_disabled: true },
    reply_markup:
      !multiple && settings.button
        ? { inline_keyboard: [[{ text: 'Read article', url: posts[0].url }]] }
        : undefined
  }
}
