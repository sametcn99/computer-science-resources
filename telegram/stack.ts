import { InlineKeyboard } from 'grammy'
import type { InputRichBlock, InputRichBlockDetails } from 'grammy/types'
import { webOrigin } from '../shared/rss/links'
import type { Post } from '../shared/rss/posts'
import type { Settings } from './config'
import { article, clip, message, resourceSummary } from './message'
import type { Pending } from './store'

type Article = ReturnType<typeof article>
export type Stack = { source: string; name: string; articles: Article[]; expires: number }
export type Active = { id: number; stack: Stack }

// Telegram counts text characters (including collapsed content) and nested
// blocks separately. Only plain strings and URL labels contribute text here.
const length = (s: string) => Array.from(s).length
const link = (text: string, url: string) => ({ type: 'url' as const, text, url })

function section(item: Article) {
  const links = [link('Read article', item.read)]
  if (item.details) links.push(link('Details', item.details))
  if (item.href !== item.read) links.push(link('Original', item.href))
  const line = links.flatMap((entry, i) => (i ? [' · ', entry] : [entry]))
  if (item.date) line.push(' · ' + item.date)
  const block: InputRichBlockDetails = { type: 'details', summary: item.title, blocks: [] }
  if (item.summary) block.blocks.push({ type: 'paragraph', text: item.summary })
  block.blocks.push({ type: 'paragraph', text: line })
  return {
    block,
    chars:
      length(item.title) +
      length(item.summary) +
      line.reduce((n, v) => n + length(typeof v === 'string' ? v : v.text), 0)
  }
}

function builder(initial: Stack) {
  const stack = { ...initial, articles: [...initial.articles] }
  const sections = stack.articles.map(section)
  let chars = sections.reduce((n, s) => n + s.chars, 0)
  let blocks = sections.reduce((n, s) => n + 1 + s.block.blocks.length, 2)
  const heading = (count: number) => stack.name + ' · ' + count + ' articles'
  return {
    stack,
    append(item: Article, expires: number) {
      const next = section(item)
      const size = chars + next.chars
      const total = blocks + 1 + next.block.blocks.length
      if (total > 500 || size + length(heading(sections.length + 1)) + length(item.tags) > 32768)
        return false
      chars = size
      blocks = total
      sections.push(next)
      stack.articles.push(item)
      stack.expires = Math.min(stack.expires, expires)
      return true
    },
    render(): RichStack | undefined {
      if (sections.length < 2) return
      sections.at(-1)!.block.is_open = true
      const latest = stack.articles.at(-1)!
      return {
        blocks: [
          { type: 'heading', size: 3, text: heading(sections.length) },
          ...sections.map((s) => s.block).reverse(),
          { type: 'footer' as const, text: latest.tags }
        ],
        keyboard: new InlineKeyboard()
          .url(latest.topic === 'Personal Blogs' ? 'More blogs' : 'More articles', latest.more)
          .url('RSS Feed', webOrigin + '/rss')
      }
    }
  }
}
export type RichStack = { blocks: InputRichBlock[]; keyboard: InlineKeyboard }

// Take a prefix of the selected publisher rows. A full or unrelated previous message must
// never consume an item or prevent a fresh message starting with that item.
export function plan(
  rows: Pending[],
  active: Active | undefined,
  settings: Settings,
  tags?: Map<string, string>
) {
  const first = rows[0]
  const post: Post = JSON.parse(first.payload)
  if (post.kind === 'resource' && rows.length > 1) {
    let latest = 0
    for (const row of rows) {
      const resource: Post = JSON.parse(row.payload)
      if (resource.kind !== 'resource') throw Error('Mixed resource batch')
      const added = Date.parse(resource.published ?? '')
      if (Number.isFinite(added)) latest = Math.max(latest, added)
    }
    return {
      count: rows.length,
      single: resourceSummary(rows.length, latest || Date.now(), settings.silent)
    }
  }
  const category = tags?.get(post.source.topic)
  const single = message(post, settings, category)
  const source = post.source.url
  if (post.kind || first.solo || !source || !URL.canParse(source)) return { count: 1, single }
  const fresh: Stack = {
    source,
    name: clip(post.source.name, 128) || new URL(source).hostname,
    articles: [],
    expires: first.expires
  }
  const previous = active?.stack.source === source ? active : undefined
  let batch = builder(previous?.stack ?? fresh)
  let edit = previous?.id
  let count = 0
  for (const row of rows) {
    if (row.solo) break
    let item: Article
    try {
      const next: Post = row === first ? post : JSON.parse(row.payload)
      if (next.kind || next.source.url !== source) break
      item = article(next, tags?.get(next.source.topic))
    } catch {
      // The malformed row gets its own failure handling at the queue head.
      break
    }
    if (!batch.append(item, row.expires)) {
      if (count) break
      edit = undefined
      batch = builder(fresh)
      if (!batch.append(item, row.expires)) return { count: 1, single }
    }
    count++
  }
  return { count, stack: batch.stack, edit, rich: batch.render(), single }
}
