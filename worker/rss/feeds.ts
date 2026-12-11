import { hackerNews } from './hacker-news'
import { Parser } from 'htmlparser2'
import { SaxesParser } from 'saxes'
import { domain, download, maxUrlLength, type Validators } from '../download'

export function safeUrl(value: string | undefined, base?: URL) {
  if (!value || value.length > maxUrlLength || !value.trim()) return
  try {
    const url = new URL(value.trim(), base)
    if (
      url.href.length > maxUrlLength ||
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !domain(url)
    )
      return
    return url
  } catch {}
}

export function discover(html: string, page: URL) {
  const links = new Set<string>()
  let base = page
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'base') base = safeUrl(attrs.href, page) ?? page
      if (
        tag !== 'link' ||
        !attrs.rel?.toLowerCase().split(/\s+/).includes('alternate') ||
        !/^application\/(rss|atom)\+xml\b/i.test(attrs.type)
      )
        return
      const link = safeUrl(attrs.href, base)
      if (
        link &&
        domain(link) === domain(page) &&
        !/\bcomments?\b/i.test(link.pathname + ' ' + attrs.title)
      )
        links.add(link.href)
    }
  })
  parser.end(html)
  return [...links].slice(0, 3)
}

function plain(value: string | undefined, limit: number) {
  let text = '',
    skip = 0
  const parser = new Parser({
    onopentag(tag) {
      if (['style', 'script', 'iframe'].includes(tag)) skip++
    },
    onclosetag(tag) {
      if (['style', 'script', 'iframe'].includes(tag)) skip--
      if (['p', 'br', 'li', 'div'].includes(tag)) text += ' '
    },
    ontext(chunk) {
      if (!skip) text += chunk
    }
  })
  parser.end(value ?? '')
  return text.replace(/\s+/g, ' ').trim().slice(0, limit)
}

export type FeedPosts = {
  title: string
  url: string
  summary: string
  published: string | null
}[]

export function parseFeed(xml: string, base: URL): FeedPosts {
  const parser = new SaxesParser()
  const stack: { name: string; url: URL }[] = []
  const posts = new Map<string, FeedPosts[number]>()
  let item: Record<string, string | undefined> | undefined
  let depth = 0
  let entries = 0
  parser.on('doctype', () => {
    throw Error('DTD forbidden')
  })
  parser.on('opentag', ({ name, attributes }) => {
    name = name.toLowerCase()
    if (!stack.length) {
      if (!['rss', 'feed', 'rdf:rdf'].includes(name)) throw Error('Unknown feed')
    }
    if (stack.length > 64) throw Error('Too deeply nested')
    const parent = stack.at(-1)
    const inherited = parent?.url ?? base
    const xmlBase = attributes['xml:base']
    const url = xmlBase ? safeUrl(xmlBase, inherited) : inherited
    if (!url) throw Error('Invalid feed base')
    stack.push({ name, url })
    if (
      !item &&
      ((name === 'entry' && parent?.name === 'feed') ||
        (name === 'item' && ['channel', 'rdf:rdf'].includes(parent?.name ?? '')))
    ) {
      if (++entries > 2048) throw Error('Too many feed entries')
      item = {}
      depth = stack.length
    } else if (
      item &&
      stack.length === depth + 1 &&
      name === 'link' &&
      attributes.href &&
      (!attributes.rel || attributes.rel === 'alternate')
    ) {
      item.link = safeUrl(attributes.href, url)?.href
    }
  })
  function add(chunk: string) {
    if (!item || stack.length <= depth) return
    const field = stack[depth].name
    if (
      [
        'title',
        'link',
        'description',
        'summary',
        'pubdate',
        'published',
        'updated',
        'dc:date',
        'guid'
      ].includes(field)
    )
      item[field] = ((item[field] ?? '') + chunk).slice(0, 8192)
  }
  parser.on('text', add)
  parser.on('cdata', add)
  parser.on('closetag', () => {
    const node = stack.pop()
    if (!node || !item || stack.length !== depth - 1) return
    const title = plain(item.title, 300)
    const url = safeUrl(
      item.link || (/^https:\/\//.test(item.guid ?? '') ? item.guid : ''),
      node.url
    )
    const date = Date.parse(item.pubdate || item.published || item.updated || item['dc:date'] || '')
    const summary = plain(item.summary || item.description, 240)
    item = undefined
    if (!title || !url || url.href === base.href || date > Date.now()) return
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key)
    const published = Number.isFinite(date) ? new Date(date).toISOString() : null
    if (url.href.length > maxUrlLength) return
    posts.set(url.href, { title, url: url.href, published, summary })
  })
  parser.write(xml).close()
  if (!posts.size) throw Error('No usable entries')
  return [...posts.values()]
    .sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
    .slice(0, 20)
}

export async function fetchFeed(href: string, previous?: Validators) {
  const { bytes, url, validators, unchanged } = await download(
    new URL(href),
    'feed',
    3,
    undefined,
    previous
  )
  return {
    validators,
    posts: unchanged ? undefined : parseFeed(new TextDecoder().decode(bytes), url)
  }
}

export async function discoverFeed(href: string, single: boolean) {
  const pinned = hackerNews.get(href)
  if (pinned) {
    try {
      const { posts, validators } = await fetchFeed(pinned)
      if (posts) return { link: pinned, posts, validators }
    } catch {}
    return
  }
  const page = new URL(href)
  page.protocol = 'https:'
  let links: string[] = []
  try {
    const { url, bytes } = await download(page)
    links = discover(new TextDecoder().decode(bytes), url)
  } catch {}
  // Never assign a shared publisher's site-wide feed to individual journals.
  if (!page.search && (page.pathname === '/' || single)) {
    for (const path of ['feed', 'rss.xml', 'rss', 'atom.xml', 'feed.xml']) {
      const root = new URL(page)
      root.search = root.hash = ''
      root.pathname = root.pathname.replace(/\/?$/, '/') + path
      links.push(root.href)
    }
  }
  for (const link of new Set(links)) {
    try {
      const result = await fetchFeed(link)
      if (result.posts) return { link, posts: result.posts, validators: result.validators }
    } catch {}
  }
}
