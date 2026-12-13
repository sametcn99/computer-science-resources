import { EmbedBuilder, escapeMarkdown, MessageFlags, type APIEmbed } from 'discord.js'
import { ButtonStyleTypes as Style, MessageComponentTypes as Component } from 'discord-interactions'
import { webOrigin, referralUrl } from '../shared/rss/links'
import { activity, topicLabel, type Post } from '../shared/rss/posts'
import { publicChannel } from '../shared/telegram-channel'
import { inviteEvery, silent } from './config'
import type { Batch, Subscription } from './store'
import { types } from './filters'
export const colors = {
  mint: 0x91f4d9,
  stack: 0x56c8b4,
  resource: 0xbba3ff,
  daily: 0x60a5fa,
  weekly: 0xfbbf24,
  success: 0x4ade80,
  warning: 0xfb923c,
  error: 0xf87171
}
export const icons = {
  logo: '📚',
  rss: '📰',
  book: '📖',
  new: '✨',
  chart: '📊',
  trophy: '🏆',
  rocket: '🚀',
  settings: '⚙️',
  success: '✅',
  search: '🔎'
}
export const emojiIds = new Map<string, string>()
export function icon(key: keyof typeof icons) {
  const id = emojiIds.get(key)
  return id ? '<a:csbuddy_' + key + ':' + id + '>' : icons[key]
}
export function clip(value: string, max: number) {
  const clean = value.replace(/\s+/gu, ' ').trim()
  return clean.length <= max ? clean : clean.slice(0, max - 1).toWellFormed() + '…'
}
const safe = (value: string, max: number) => clip(escapeMarkdown(value), max)
const rss = webOrigin + '/rss'
export const link = (label: string, url: string) => ({
  type: Component.BUTTON,
  style: Style.LINK,
  label,
  url
})
export const action = (label: string, custom_id: string) => ({
  type: Component.BUTTON,
  style: Style.PRIMARY,
  label,
  custom_id
})
export const row = (...components: (ReturnType<typeof link> | ReturnType<typeof action>)[]) => ({
  type: Component.ACTION_ROW,
  components
})
export const card = (title: string, description: string, color: number = colors.mint) =>
  new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).toJSON()
export function welcome() {
  const telegram = publicChannel(webOrigin)
  return {
    embeds: [
      card(
        icon('logo') + ' Welcome to CSBuddy!',
        'Follow engineering blogs, research papers and new learning resources in your server. Get daily or weekly Most Read reports.\n\n' +
          icon('rocket') +
          ' **Choose a channel**\nRun `/csbuddy subscribe` there, pick topics, publishers and keywords, then confirm. Each channel has its own settings.'
      )
    ],
    components: [
      row(action('Set up this channel', 'cs:setup'), action('Help', 'cs:help')),
      row(
        link('Website', webOrigin),
        link('RSS Feed', rss),
        ...(telegram ? [link('Telegram', 'https://t.me/' + telegram)] : []),
        link('Guide', webOrigin + '/docs/discord')
      )
    ]
  }
}
export function article(p: Post) {
  const original = referralUrl(p.publisherUrl ?? p.url, 'discord', 'title')
  const read = p.articleId ? webOrigin + '/go/' + p.articleId + '?via=discord' : original
  const details = p.articleId
    ? rss + '/post/' + p.articleId + '?utm_source=discord&utm_medium=social'
    : rss
  const more = rss + '?topic=' + encodeURIComponent(topicLabel(p.source))
  return { original, read, details, more }
}
const topicLink = (p: Post) =>
  link(p.source.topic === 'Personal Blogs' ? 'More blogs' : 'More articles', article(p).more)
function articleEmbed(p: Post, stack: boolean) {
  const a = article(p)
  const e = new EmbedBuilder()
    .setColor(stack ? colors.stack : colors.mint)
    .setAuthor({ name: clip(p.source.name, 100) })
    .setTitle(safe(p.title, 220))
    .setURL(a.original.length <= 2048 ? a.original : a.details)
    .setFooter({ text: 'CSBuddy · ' + clip(topicLabel(p.source), 100) })
  if (p.published && Number.isFinite(Date.parse(p.published))) e.setTimestamp(new Date(p.published))
  const description = [
    icon('rss') + ' ' + safe(p.summary, 240),
    stack ? '[Read article](' + a.read + ') · [Details](' + a.details + ')' : ''
  ]
    .join('\n')
    .trim()
  if (description) e.setDescription(description)
  return e
}
export function render(s: Subscription, b: Batch, install?: string, interval = inviteEvery) {
  let embeds: APIEmbed[] = []
  let buttons: ReturnType<typeof link>[] = []
  let batch = b
  const first = b.items[0].post
  if (b.report) {
    const weekly = b.report.period === '7d'
    const window = weekly ? '7d' : '24h'
    const title = icon(weekly ? 'trophy' : 'chart') + ' ' + types[window] + ' · ' + b.report.day
    const body = b.items
      .map(
        ({ post: p }, i) =>
          i +
          1 +
          '. [' +
          safe(p.title, 108) +
          '](' +
          article(p).details +
          ')\n' +
          safe(p.source.name, 54) +
          ' · ' +
          activity(p)
      )
      .join('\n\n')
    const compact = b.items
      .map(
        ({ post: p }, index) => String(index + 1) + '. ' + safe(p.title, 108) + ' · ' + activity(p)
      )
      .join('\n\n')
    embeds = [
      card(
        title,
        body.length <= 4096 && s.error !== 400 ? body : compact,
        weekly ? colors.weekly : colors.daily
      )
    ]
    buttons = [link('Most Read', rss + '?view=most-read&window=' + window), link('RSS Feed', rss)]
  } else if (s.error === 400 && !b.edit) {
    // An upstream URL or a combined card can be rejected by Discord. Retry one
    // article using only CSBuddy links so the rest of the queue can advance.
    batch = { items: [b.items[0]] }
    embeds = [card('CSBuddy', safe(first.title, 200))]
    buttons = [
      link(
        first.kind ? 'View resource' : 'Details',
        first.kind ? first.url : article(first).details
      )
    ]
  } else if (first.kind) {
    const n = b.items.length
    const e = card(
      icon('book') + ' ' + (n > 1 ? n + ' new resources added to CSBuddy' : safe(first.title, 180)),
      n > 1
        ? icon('new') +
            ' New additions matching your subscription.\n' +
            clip([...new Set(b.items.map((i) => topicLabel(i.post.source)))].join(' · '), 420)
        : safe(first.summary || first.source.topic, 480),
      colors.resource
    )
    if (n === 1) {
      e.footer = { text: clip(topicLabel(first.source), 180) }
      e.url = first.url
      buttons.push(link('View resource', first.url))
    }
    const published = b.items.reduce(
      (max, i) => Math.max(max, Date.parse(i.post.published ?? '') || 0),
      0
    )
    if (published) e.timestamp = new Date(published).toISOString()
    embeds = [e]
    buttons.push(link('All resources', webOrigin + '/resources'), link('RSS Feed', rss))
  } else {
    let edit = b.edit
    const cards = (edit?.items ?? []).map((i) => articleEmbed(i.post, true))
    let size = cards.reduce((sum, e) => sum + e.length, 0),
      count = 0
    for (const item of b.items) {
      const next = articleEmbed(item.post, true)
      if (cards.length >= 10 || size + next.length > 6000) {
        if (count) break
        cards.length = 0
        size = 0
        edit = undefined
      }
      size += next.length
      cards.push(next)
      count++
    }
    batch = { items: b.items.slice(0, count), edit }
    if (cards.length === 1) {
      const a = article(first)
      embeds = [articleEmbed(first, false).toJSON()]
      buttons = [link('Read article', a.read), link('Details', a.details), topicLink(first)]
    } else {
      embeds = cards.reverse().map((c) => c.toJSON())
      buttons = [topicLink(first), link('RSS Feed', rss)]
    }
  }
  const show =
    !!install &&
    s.filters.invite &&
    (batch.edit ? batch.edit.invite : interval > 0 && (s.count + 1) % interval === 0)
  buttons = buttons.filter((b) => b.url.length <= 512)
  const components = buttons.length ? [row(...buttons)] : []
  if (show && install) components.push(row(link('Add CSBuddy to your server', install)))
  return { batch, show, body: { embeds, components } }
}
export function outgoing(id: string) {
  return {
    flags: silent ? MessageFlags.SuppressNotifications : 0,
    nonce: Bun.SHA256.hash(id, 'hex').slice(0, 24),
    enforce_nonce: true,
    allowed_mentions: { parse: [] }
  }
}
