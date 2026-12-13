import { z } from 'zod'
import { keywords } from '../shared/rss/keywords'
import { redistribute } from '../shared/rss/rights'
import type { Post } from '../shared/rss/posts'
import type { Database } from 'bun:sqlite'
import type { inventory } from './inventory'

export const types = {
  article: 'New RSS articles',
  resource: 'New resources',
  '24h': 'Daily Most Read',
  '7d': 'Weekly Most Read'
}
export const fields = ['title', 'summary', 'source', 'topic', 'subtopic'] as const
const urls = z.array(z.string().max(2048)).max(24)
export const schema = z.object({
  types: z.array(z.enum(['article', 'resource', '24h', '7d'])).min(1),
  paths: z.array(z.string()),
  sources: urls,
  excludedSources: urls,
  include: z.string().max(512),
  exclude: z.string().max(512),
  all: z.boolean(),
  fields: z.array(z.enum(fields)).min(1),
  invite: z.boolean()
})
export type Filters = z.infer<typeof schema>
export function defaults(): Filters {
  return {
    types: ['article', 'resource', '24h', '7d'],
    paths: [],
    sources: [],
    excludedSources: [],
    include: '',
    exclude: '',
    all: false,
    fields: [...fields],
    invite: true
  }
}
type Inventory = ReturnType<typeof inventory>
export async function loadCatalog() {
  const data: Inventory = Bun.env.DISCORD_CATALOG
    ? await Bun.file(Bun.env.DISCORD_CATALOG).json()
    : (await import('./inventory')).inventory()
  return new Catalog(data)
}
export class Catalog {
  nodes: Inventory['nodes']
  names = new Map<string, string>()
  topics = new Map<string, string>()
  children = new Map<string, string>()
  resources = new Map<string, [string, string]>()
  publishers = new Map<string, string>()
  constructor(data: Inventory) {
    this.nodes = data.nodes
    for (const { name, id, parent } of data.nodes) {
      this.names.set(id, name)
      if (!parent) continue
      if (parent.includes('/')) this.children.set(parent + '/' + name, id)
      else {
        if (this.topics.has(name)) throw Error('Ambiguous topic in Discord catalog: ' + name)
        this.topics.set(name, id)
      }
    }
    for (const [url, name, slug] of data.publishers) {
      this.resources.set(slug, [url, name])
      this.publishers.set(url, name)
    }
  }
  refresh(db: Database) {
    const row = db
      .query<{ facets: string }, []>('SELECT facets FROM publications ORDER BY slot DESC LIMIT 1')
      .get()
    if (row)
      for (const [url, name] of JSON.parse(row.facets))
        if (name !== 'CSBuddy') this.publishers.set(url, name)
  }
  path(post: Post) {
    const t = this.topics.get(post.source.topic)
    return t && post.source.subtopic ? (this.children.get(t + '/' + post.source.subtopic) ?? t) : t
  }
  source(post: Post) {
    if (!post.kind) return post.source
    const resource = this.resources.get(post.url.split('/').at(-1)!)
    return resource ? { ...post.source, url: resource[0], name: resource[1] } : post.source
  }
  accepts(f: Filters, post: Post, type: Filters['types'][number] = post.kind ?? 'article') {
    if (!f.types.includes(type)) return false
    const path = this.path(post)
    if (
      f.paths.length &&
      (!path || !f.paths.some((id) => path === id || path.startsWith(id + '/')))
    )
      return false
    const source = this.source(post)
    if (
      (f.sources.length && !f.sources.includes(source.url)) ||
      f.excludedSources.includes(source.url)
    )
      return false
    return keywords(f, { ...redistribute(post), source })
  }
}
export function readPost(payload: string, now = Date.now()) {
  try {
    const p: Post = JSON.parse(payload)
    const expires = p.expiresAt ?? Date.parse(p.published ?? '') + 2592000000
    if (
      !(expires > now) ||
      !p.title.trim() ||
      !p.source.name ||
      typeof p.summary !== 'string' ||
      !p.source.topic
    )
      return
    for (const href of [p.url, p.publisherUrl ?? p.url, p.source.url]) {
      const u = new URL(href)
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) return
    }
    return { ...redistribute(p), expiresAt: expires }
  } catch {
    return
  }
}
export function preview(db: Database, catalog: Catalog, f: Filters) {
  const posts: Post[] = []
  if (!f.types.includes('article') && !f.types.includes('resource')) return posts
  for (const { payload } of db
    .query<{ payload: string }, []>('SELECT payload FROM rss_events ORDER BY sequence DESC')
    .iterate()) {
    const p = readPost(payload)
    if (p && catalog.accepts(f, p)) posts.push(p)
    if (posts.length === 3) break
  }
  return posts
}
