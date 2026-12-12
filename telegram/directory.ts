import type { Database } from 'bun:sqlite'
import { webOrigin } from '../shared/rss/links'
import { hashtag, publisherTag } from './message'
import type { inventory } from './inventory'

export type Inventory = typeof inventory
export type Sources = [string, string][]
export function activeSources(db: Database): Sources {
  const row = db
    .query<{ facets: string }, []>('SELECT facets FROM publications ORDER BY slot DESC LIMIT 1')
    .get()
  return row ? JSON.parse(row.facets) : []
}

export function categoryTag(name: string) {
  return hashtag(name.replace(/\b\w/g, (c) => c.toUpperCase()))
}
export function categoryTags(index: Inventory) {
  return new Map(
    index.groups.flatMap((g) => g.topics.map((topic) => [topic, categoryTag(g.name)] as const))
  )
}

const escapeText = (text: string) => Bun.escapeHTML(text)
const number = (n: number) => n.toLocaleString('en-US')
export function directory(index: Inventory, sources: Sources) {
  const publishers = sources
    .filter(([url]) => url !== webOrigin + '/resources')
    .map(([url, name]) => ({ url, name, tag: publisherTag(name, url) }))
    .sort((a, b) => a.tag.localeCompare(b.tag, 'en') || a.url.localeCompare(b.url, 'en'))
  if (!publishers.length) return
  const groups = new Map<string, string[]>()
  const ranges = ['0–9', 'A–C', 'D–F', 'G–I', 'J–L', 'M–O', 'P–R', 'S–U', 'V–Z', 'Other']
  for (const { tag } of publishers) {
    const initial = tag[1].toUpperCase()
    const label =
      ranges.find((r) => r.length === 3 && r[0] <= initial && r[2] >= initial) ?? 'Other'
    const group = groups.get(label) ?? []
    group.push(tag)
    groups.set(label, group)
  }
  const topicCount = index.groups.reduce((n, g) => n + g.topics.length, 0)
  const html = [
    '<h2>CSBuddy · Channel index</h2>',
    '<p>' +
      number(index.resources) +
      ' resources · ' +
      topicCount +
      ' topics · ' +
      number(publishers.length) +
      ' publishers</p>',
    '<p>Expand a section and tap a hashtag to find posts in this channel.</p>',
    '<hr/>',
    '<h3>Categories</h3>',
    ...index.groups.map(({ name, topics }, i) => {
      const tag = categoryTag(name)
      const tags = [
        tag,
        ...topics.map(hashtag).filter((t) => t.toLowerCase() !== tag.toLowerCase())
      ]
      return (
        '<details' +
        (i === 0 ? ' open' : '') +
        '><summary>' +
        escapeText(name) +
        ' · ' +
        topics.length +
        '</summary><p>' +
        tags.join('  ') +
        '</p></details>'
      )
    }),
    '<hr/>',
    '<h3>Publishers</h3>',
    ...ranges.flatMap((label) => {
      const list = groups.get(label)
      if (!list) return []
      const parts = Object.values(Object.groupBy(list, (t) => t[1].toUpperCase()))
      const content = parts.map((tags) => '<p>' + tags!.join('  ') + '</p>').join('')
      return [
        '<details' +
          (label === '0–9' && list.length <= 4 ? ' open' : '') +
          '><summary>' +
          label +
          ' · ' +
          list.length +
          '</summary>' +
          content +
          '</details>'
      ]
    }),
    '<hr/>',
    '<footer>#CSBuddyCatalog  ·  #NewResource</footer>'
  ].join('\n')
  const length = Array.from(html.replace(/<[^>]+>/g, '')).length
  if (length > 32768 || (html.match(/<(?:details|p|h[1-6]|hr|footer)\b/g) ?? []).length > 500)
    throw Error('Telegram directory is too large')
  const keyboard = {
    inline_keyboard: [
      [
        { text: 'All resources', url: webOrigin + '/resources' },
        { text: 'RSS feed', url: webOrigin + '/rss' }
      ]
    ]
  }
  const hash = Bun.SHA256.hash(JSON.stringify([index.revision, publishers, html, keyboard]), 'hex')
  return { html, keyboard, hash, length, publishers: publishers.length }
}
export type Directory = NonNullable<ReturnType<typeof directory>>
