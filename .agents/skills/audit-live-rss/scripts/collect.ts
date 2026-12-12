import { mkdir, mkdtemp } from 'node:fs/promises'
import type { Post } from '../../../../shared/rss/posts'

const endpoint = 'https://csbuddy.dev/rss/posts.json'

function http(value: string) {
  return typeof value === 'string' && /^https?:\/\//i.test(value) && URL.canParse(value)
}

function validate(post: Post, index: number) {
  if (
    !post?.source ||
    !http(post.url) ||
    !http(post.source.url) ||
    ![post.title, post.source.name, post.source.topic].every(
      (s) => typeof s === 'string' && s.trim()
    ) ||
    typeof post.summary !== 'string' ||
    typeof post.published !== 'string' ||
    !Number.isFinite(Date.parse(post.published))
  )
    throw Error('Unexpected RSS row ' + index)
}

function destination(url: string) {
  const link = new URL(url)
  for (const key of [...link.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid)$/i.test(key)) link.searchParams.delete(key)
  }
  link.hash = ''
  return link.href
}

const cues: Record<string, RegExp> = {
  solicitation:
    /\b(casino|jackpot|sportsbook|payday loans?|guaranteed returns?|buy followers|promo codes?|free spins|whatsapp|airdrop|coupons?)\b/i,
  promotion:
    /\b(shop now|book a demo|register now|sign up now|limited time|discount|save \d+% (?:off|on)|sponsored|early bird|black friday|giveaway)\b/i,
  general:
    /\b(obituary|horoscope|zodiac|celebrity|wedding|recipes?|football|cricket|mortgage|weight loss|real estate|tourism|vacation|election|box office|fashion|beauty|dating|luxury|lottery|astrology|travel guide|patients?|athletes?|clinical trial|nurses|surgery|biopsies)\b/i,
  corporate:
    /\b(announces appointment|quarterly results|dividend|acquisition|funding round|earnings call|press release|appoints|named a leader)\b/i
}

export function analyze(posts: Post[]) {
  posts.forEach(validate)
  const rows = posts.map((post, i) => ({
    ...post,
    id: i + 1,
    host: new URL(post.url).hostname,
    signals: Object.keys(cues).filter((key) => cues[key].test(post.title + ' ' + post.summary))
  }))
  const clusters = []
  for (const [signal, key] of [
    ['sameLink', (p: Post) => destination(p.url)],
    ['sameTitle', (p: Post) => p.title.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()],
    ['sameIntro', (p: Post) => (p.summary.length >= 100 ? p.summary.slice(0, 100) : '')]
  ] as const) {
    for (const [value, group] of Object.entries(Object.groupBy(rows, key))) {
      if (!value || !group || group.length < 2) continue
      clusters.push({ signal, ids: group.map((p) => p.id) })
      for (const row of group) row.signals.push(signal)
    }
  }
  const sources = [...Map.groupBy(rows, (p) => p.source.url).values()]
    .map((group) => {
      const flagged = group.filter((p) => p.signals.length)
      const others = group.filter((p) => !p.signals.length)
      return {
        ...group[0].source,
        total: group.length,
        candidates: flagged.map((p) => p.id),
        control: others[Math.floor(others.length / 2)]?.id ?? null,
        ids: group.map((p) => p.id)
      }
    })
    .sort((a, b) => b.candidates.length - a.candidates.length || b.total - a.total)
  return { rows, sources, clusters }
}

if (import.meta.main) {
  const res = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw Error('RSS export HTTP ' + res.status)
  const raw = await res.text()
  const fetchedAt = new Date().toISOString()
  const posts = JSON.parse(raw)
  if (!Array.isArray(posts) || !posts.length)
    throw Error('Empty or invalid export. Check live reader availability.')
  const { rows, sources, clusters } = analyze(posts)
  const dates = rows.map((p) => new Date(p.published as string).toISOString()).sort()
  await mkdir('.cache', { recursive: true })
  const dir = await mkdtemp('.cache/rss-audit-')
  const meta = {
    endpoint,
    fetchedAt,
    serverDate: res.headers.get('date'),
    sha256: new Bun.CryptoHasher('sha256').update(raw).digest('hex'),
    oldest: dates[0],
    newest: dates.at(-1),
    rows: rows.length,
    uniqueUrls: new Set(rows.map((p) => p.url)).size,
    sources: sources.length,
    candidates: rows.filter((p) => p.signals.length).length,
    clusters: clusters.length
  }
  for (const [name, data] of Object.entries({ posts: rows, sources, clusters })) {
    await Bun.write(
      dir + '/' + name + '.jsonl',
      data.map((row) => JSON.stringify(row)).join('\n') + '\n'
    )
  }
  await Bun.write(dir + '/meta.json', JSON.stringify(meta, null, 2))
  console.log(JSON.stringify({ dir, ...meta }, null, 2))
}
