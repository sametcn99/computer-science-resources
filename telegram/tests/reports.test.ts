import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { webOrigin } from '../../shared/rss/links'
import { config } from '../config'
import { publisher, TelegramError } from '../publisher'
import { loadRanking, reportMessage, reportSync, scheduled } from '../reports'

const sunday = Date.parse('2026-12-13T17:00:00Z')
const hour = 3600000
const expiry = sunday + 20 * 24 * hour
const rows = Array.from({ length: 12 }, (_, i) => ({
  title: 'Article ' + i,
  url: 'https://example.org/article/' + i,
  source: {
    name: 'Source ' + (i % 2),
    url: 'https://example.org/' + (i % 2),
    topic: 'Development'
  },
  articleId: expiry.toString(36) + '-' + i.toString(16).padStart(32, '0'),
  published: new Date(sunday).toISOString(),
  summary: '',
  opens: 12 - i,
  expiresAt: expiry
}))
const settings = config({ TELEGRAM_BOT_TOKEN: '1:test' })!

test('reports follow the Istanbul calendar and default to the official channel only', () => {
  expect(settings.reports).toBeTrue()
  expect(config({ TELEGRAM_BOT_TOKEN: '1:test', TELEGRAM_REPORTS: 'false' })?.reports).toBeFalse()
  expect(
    config({ TELEGRAM_BOT_TOKEN: '1:test', TELEGRAM_CHANNEL: '@another' })?.reports
  ).toBeFalse()
  expect(scheduled(sunday - 1)).toBeUndefined()
  expect(scheduled(sunday)).toEqual({ period: '7d', day: '2026-12-13' })
  expect(scheduled(sunday + hour - 1)?.period).toBe('7d')
  expect(scheduled(sunday + hour)?.period).toBe('24h')
  expect(scheduled(sunday + 2 * hour)).toBeUndefined()
  expect(scheduled(sunday + 24 * hour)).toBeUndefined()
  expect(scheduled(sunday + 25 * hour)).toEqual({ period: '24h', day: '2026-12-14' })
})

test('uses homepage ordering, counts only listed posts, and links titles and details separately', async () => {
  for (const period of ['24h', '7d'] as const) {
    const result = await loadRanking(period, (async (url: string) => {
      expect(url).toBe(webOrigin + '/rss/most-read.json?window=' + period)
      return Response.json({ rows })
    }) as unknown as typeof fetch)
    const body = reportMessage(
      [{ ...result[0], shares: 2, saves: 1 }, ...result.slice(1)],
      period,
      true,
      sunday
    )!
    expect(body.text).toContain('12 opens · 2 shares · 1 save · Details')
    expect(body.text).not.toContain('0 shares')
    const daily = period === '24h'
    expect(body.text).toContain(
      daily ? '50 opens across 5 articles' : '75 opens across 10 articles'
    )
    expect(body.text).toContain('2 publishers')
    expect(body.text).toContain(daily ? '#DailyDigest' : '#WeeklyDigest')
    const links = body.entities.filter((e) => e.type === 'text_link')
    expect(links.length).toBe(daily ? 10 : 20)
    expect(links[0].url).toContain('utm_content=' + (daily ? 'daily' : 'weekly') + '_digest')
    expect(links[1].url).toStartWith(webOrigin + '/rss/post/' + rows[0].articleId + '?')
    expect(body.text.slice(links[2].offset, links[2].offset + links[2].length)).toBe('Article 1')
    expect(body.reply_markup.inline_keyboard[0][0]).toMatchObject({
      url: webOrigin + '/rss?view=most-read&window=' + period
    })
    expect(body.disable_notification).toBeTrue()
    expect(body.link_preview_options.is_disabled).toBeTrue()
  }
})
test('filters invalid and expired entries, avoids duplicates and bounds Unicode message size', () => {
  const one = rows[11]
  const signed = { ...one, url: 'https://example.org/story?sig=abc' }
  const body = reportMessage(
    [
      { ...rows[1], kind: 'resource' },
      { ...rows[2], url: 'javascript:void(0)' },
      { ...rows[3], opens: 0 },
      signed,
      signed
    ],
    '7d',
    true,
    sunday
  )!
  expect(body.text).toContain('1 open across 1 article')
  expect(body.entities.find((e) => e.type === 'text_link')?.url).toBe(signed.url)
  expect(reportMessage(rows, '7d', true, expiry)).toBeUndefined()
  const long = reportMessage(
    rows.map((r) => ({
      ...r,
      title: '🚀'.repeat(500),
      source: { ...r.source, name: '🌐'.repeat(200) }
    })),
    '7d',
    true,
    sunday
  )!
  expect(long.text.length).toBeLessThanOrEqual(4096)
  expect(long.text.isWellFormed()).toBeTrue()
})

test('real grammY envelope, one send per channel and slot across restarts, no replay', async () => {
  const db = new Database(':memory:')
  let now = sunday
  const sent: string[] = []
  const api = publisher(settings, (async (url: string, init: RequestInit) => {
    const payload = JSON.parse(String(init.body))
    sent.push(url.split('/').at(-1)!)
    expect(payload.chat_id).toBe(-123)
    return Response.json({ ok: true, result: { message_id: 201 } })
  }) as unknown as typeof fetch)
  const run = () =>
    reportSync(
      db,
      '@test',
      true,
      async () => rows,
      () => now
    )(-123, api)
  expect(await run()).toBeTrue()
  expect(await run()).toBeFalse()
  now += hour
  expect(await run()).toBeTrue()
  now += 25 * hour
  expect(await run()).toBeFalse()
  now += 23 * hour
  expect(await run()).toBeTrue()
  expect(sent).toEqual(['sendMessage', 'sendMessage', 'sendMessage'])
  expect(db.query('SELECT count(*) FROM channel_reports').values()).toEqual([[2]])
  db.close()
})
test('empty lists, fetch failures, API rejections and uncertain deliveries are handled separately', async () => {
  const db = new Database(':memory:')
  const ok = { send: async () => 1 }
  const sync = (id: string, load = async () => rows) => reportSync(db, id, true, load, () => sunday)
  expect(await sync('empty', async () => [])(-1, ok)).toBeFalse()
  expect(await sync('empty')(-1, ok)).toBeFalse()
  await expect(
    sync('offline', async () => {
      throw Error('offline')
    })(-1, ok)
  ).rejects.toThrow('offline')
  expect(await sync('offline')(-1, ok)).toBeTrue()
  for (const code of [429, 0, 502]) {
    const id = String(code)
    await expect(
      sync(id)(-1, {
        send: async () => {
          throw new TelegramError(code)
        }
      })
    ).rejects.toThrow()
    expect(await sync(id)(-1, ok)).toBe(code === 429)
  }
  db.close()
})
