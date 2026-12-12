import type { Database } from 'bun:sqlite'
import { FormattedString } from '@grammyjs/parse-mode'
import { InlineKeyboard } from 'grammy'
import { deadline, referralUrl, webOrigin } from '../shared/rss/links'
import { activity, type Post } from '../shared/rss/posts'
import { clip, type message } from './message'
import { TelegramError, type publisher } from './publisher'

export type Period = '24h' | '7d'
const zone = 'Europe/Istanbul'
const local = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  hourCycle: 'h23'
})
const dateLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone,
  year: 'numeric',
  month: 'short',
  day: 'numeric'
})

// Allow recovery within the scheduled hour, never replay historical reports.
export function scheduled(now: number) {
  const { year, month, day, weekday, hour } = Object.fromEntries(
    local.formatToParts(now).map((p) => [p.type, p.value])
  )
  const period: Period | undefined =
    hour === '21' ? '24h' : weekday === 'Sun' && hour === '20' ? '7d' : undefined
  return period && { period, day: year + '-' + month + '-' + day }
}

export async function loadRanking(period: Period, request: typeof fetch = fetch): Promise<Post[]> {
  const response = await request(webOrigin + '/rss/most-read.json?window=' + period, {
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
    headers: { Accept: 'application/json' }
  })
  if (!response.ok) throw Error('Most Read unavailable')
  const data = await response.json()
  if (!Array.isArray(data?.rows)) throw Error('Invalid Most Read response')
  return data.rows
}

export function reportMessage(
  rows: Post[],
  period: Period,
  silent: boolean,
  now = Date.now()
): ReturnType<typeof message> | undefined {
  const weekly = period === '7d'
  const label = weekly ? 'Weekly' : 'Daily'
  const campaign = label.toLowerCase() + '_digest'
  const entries = []
  const seen = new Set<string>()
  for (const post of rows) {
    const id = post.articleId
    if (
      !id ||
      post.kind ||
      seen.has(id) ||
      deadline(id) <= now ||
      post.expiresAt !== deadline(id) ||
      !Number.isSafeInteger(post.opens) ||
      !post.opens ||
      post.opens < 1 ||
      !post.title?.trim() ||
      !post.source?.name?.trim()
    )
      continue
    const target = URL.parse(post.publisherUrl ?? post.url)
    if (
      !target ||
      !['http:', 'https:'].includes(target.protocol) ||
      target.username ||
      target.password ||
      target.origin !== URL.parse(post.url)?.origin
    )
      continue
    seen.add(id)
    entries.push({
      post,
      id,
      opens: post.opens,
      href: referralUrl(post.publisherUrl ?? post.url, 'telegram', campaign)
    })
    if (entries.length === (weekly ? 10 : 5)) break
  }
  if (!entries.length) return
  const opens = (n: number) => n.toLocaleString('en-US') + (n === 1 ? ' open' : ' opens')
  const total = entries.reduce((sum, row) => sum + row.opens, 0)
  const sources = new Set(entries.map(({ post }) => post.source.url)).size
  let body = FormattedString.b((weekly ? '📊 ' : '🗞️ ') + label + ' Most Read')
    .plain('\nLast ' + (weekly ? '7 days' : '24 hours') + ' · ' + dateLabel.format(now) + '\n\n')
    .blockquote(
      FormattedString.b(opens(total)).plain(
        ' across ' +
          entries.length +
          (entries.length === 1 ? ' article' : ' articles') +
          '\n' +
          sources +
          (sources === 1 ? ' publisher' : ' publishers') +
          ' · Ranked by CSBuddy opens'
      )
    )
  for (const [i, { post, id, href }] of entries.entries()) {
    const details =
      webOrigin +
      '/rss/post/' +
      id +
      '?utm_source=telegram&utm_medium=social&utm_campaign=csbuddy_feed&utm_content=' +
      campaign
    body = body
      .plain('\n\n')
      .b(i + 1 + '. ')
      .b(FormattedString.link(clip(post.title.replace(/\s+/g, ' '), 96), href))
      .plain(
        '\n' + clip(post.source.name.replace(/\s+/g, ' '), 44) + ' · ' + activity(post) + ' · '
      )
      .link('Details', details)
  }
  const { text, entities } = body.plain('\n\n#CSBuddy · #MostRead · #' + label + 'Digest')
  return {
    text,
    entities,
    disable_notification: silent,
    protect_content: false,
    link_preview_options: { is_disabled: true },
    reply_markup: new InlineKeyboard()
      .url('Most Read · ' + period, webOrigin + '/rss?view=most-read&window=' + period)
      .url('RSS Feed', webOrigin + '/rss')
  }
}

export function reportSync(
  db: Database,
  channel: string,
  silent: boolean,
  load = loadRanking,
  clock = Date.now
) {
  db.run(`CREATE TABLE IF NOT EXISTS channel_reports(
 channel TEXT,period TEXT,day TEXT,status TEXT,PRIMARY KEY(channel,period))`)
  const last = db.query<{ day: string }, [string, string]>(
    'SELECT day FROM channel_reports WHERE channel=? AND period=?'
  )
  const claim = db.query(`INSERT INTO channel_reports(channel,period,day,status) VALUES(?,?,?,?)
 ON CONFLICT(channel,period) DO UPDATE SET day=excluded.day,status=excluded.status WHERE day<excluded.day`)
  return async function sync(chat: number, api: Pick<ReturnType<typeof publisher>, 'send'>) {
    const slot = scheduled(clock())
    if (!slot) return false
    const { period, day } = slot
    if ((last.get(channel, period)?.day ?? '') >= day) return false
    const rows = await load(period)
    const now = clock()
    const current = scheduled(now)
    if (current?.period !== period || current.day !== day) return false
    const body = reportMessage(rows, period, silent, now)
    if (rows.length && !body) throw Error('No valid ranked articles')
    // Reserve before sending. An interrupted send might already have reached Telegram.
    if (!claim.run(channel, period, day, body ? 'pending' : 'empty').changes || !body) return false
    try {
      await api.send(chat, body)
    } catch (error) {
      // Only a definitive rejection is safe to retry.
      if (error instanceof TelegramError && error.code >= 400 && error.code < 500) {
        db.run('DELETE FROM channel_reports WHERE channel=? AND period=? AND day=?', [
          channel,
          period,
          day
        ])
      }
      throw error
    }
    db.run("UPDATE channel_reports SET status='sent' WHERE channel=? AND period=? AND day=?", [
      channel,
      period,
      day
    ])
    console.log('Published Telegram Most Read', period, day)
    return true
  }
}
