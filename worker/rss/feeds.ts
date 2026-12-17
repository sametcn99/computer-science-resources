import type { FeedFormat } from '../../shared/inspection'
import { rules } from './rules'
import { cleanSummary, differentLanguage, eligible, inSection, revisionTarget } from './quality'
import { sectionLinks, datedPosts } from './indexes'
import type { Post } from '../../shared/rss/posts'
import { signed } from '../../shared/rss/links'
import { Parser } from 'htmlparser2'
import { SaxesParser } from 'saxes'
import { domain, download, HttpError, maxUrlLength, type Validators } from '../download'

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

// Older feeds sometimes still publish HTTP permalinks on their own HTTPS host.
function articleUrl(value: string | undefined, base: URL) {
  if (value && /^http:\/\//i.test(value.trim())) {
    const upgraded = safeUrl(value.trim().replace(/^http:/i, 'https:'))
    return upgraded?.hostname === base.hostname ? upgraded : undefined
  }
  return safeUrl(value, base)
}

const feedType = /^application\/(?:(?:rss|atom|rdf)\+xml|feed\+json)\b/i
const feedPath =
  /(?:\/(?:(?:feed|rss2?|atom)(?:\.xml)?|index\.xml|feed\.json|subscribe|feeds)\/?|\.(?:atom|rss)|[.-](?:rss|atom|feed)\.xml)$/i
const label =
  /^\s*(?:(?:subscribe(?: to)?|open|follow|full text|news)\s+)?(?:rss2?|atom|json\s+feed)(?:\s|$|[-:])/i

export function htmlPage(body: string) {
  return (
    !body.trimStart().startsWith('{') &&
    /^(?:\s|<!--[\s\S]*?-->)*<(?:html|head|body|!doctype html|link|a)\b/i.test(body.slice(0, 4096))
  )
}

export function scanPage(html: string, page: URL, header = '', inspection = false) {
  const formats = new Map<string, FeedFormat>()
  const pageDomain = domain(page)
  const advertised = new Set<string>()
  const linked = new Set<string>()
  let base = page
  let archive: string | undefined
  let anchor: { href: string; text: string } | undefined

  function consider(href: string | undefined, title: string, type: string, alternate: boolean) {
    const typed = feedType.test(type)
    if (!href || /\bcomments?\b/i.test(title)) return
    const link = articleUrl(href, base)
    if (!link || domain(link) !== pageDomain || /\bcomments?\b/i.test(link.pathname + link.search))
      return
    link.hash = ''
    if (link.href === page.href || (!inspection && rules.blocked(link.href))) return
    if (typed && inspection)
      formats.set(link.href, /json/i.test(type) ? 'JSON Feed' : /atom/i.test(type) ? 'Atom' : 'RSS')
    if (alternate && typed) advertised.add(link.href)
    else if (
      typed ||
      label.test(title) ||
      feedPath.test(link.pathname) ||
      /^(?:rss2?|atom)$/i.test(link.searchParams.get('feed') ?? '')
    )
      linked.add(link.href)
    else if (
      !archive &&
      page.pathname === '/' &&
      !link.search &&
      /^\/(blog|news|articles|posts|engineering)\/?$/i.test(link.pathname)
    )
      archive = link.href
  }

  // Some publishers only advertise their alternatives in HTTP Link headers.
  for (const part of header.split(/,\s*(?=<)/)) {
    const href = part.match(/^\s*<([^>]+)>/)?.[1]
    if (!href || !/;\s*rel\s*=\s*"?alternate\b/i.test(part)) continue
    const type = part.match(/;\s*type\s*=\s*"?([^";\s]+)/i)?.[1] ?? ''
    consider(href, part.match(/;\s*title\s*=\s*"([^"]*)"/i)?.[1] ?? '', type, true)
  }

  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'base') base = safeUrl(attrs.href, page) ?? page
      if (tag !== 'link' && tag !== 'a') return
      const typed = feedType.test(attrs.type)
      const alternate = attrs.rel?.toLowerCase().split(/\s+/).includes('alternate') ?? false
      if (tag === 'link' && !alternate) return
      const title = [attrs.title, attrs['aria-label'], ''].join(' ')
      if (tag === 'a' && !typed) {
        anchor = { href: attrs.href, text: title }
      } else consider(attrs.href, title, attrs.type ?? '', alternate)
    },
    ontext(text) {
      if (anchor && anchor.text.length < 128) anchor.text += text.slice(0, 128)
    },
    onclosetag(tag) {
      if (tag !== 'a' || !anchor) return
      const { href, text } = anchor
      anchor = undefined
      // Avoid constructing URLs for the hundreds of unrelated anchors in large pages.
      if (
        label.test(text) ||
        /(?:subscribe|feed|rss|atom|index\.xml|blog|news|articles|posts|engineering)/i.test(href)
      )
        consider(href, text, '', false)
    }
  })
  parser.end(html)
  return {
    links: [...new Set([...advertised, ...linked])].slice(0, inspection ? 9 : 3),
    archive,
    formats
  }
}

export function discover(html: string, page: URL, header?: string) {
  return scanPage(html, page, header).links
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

export type FeedPosts = Omit<Post, 'source'>[]

export function parseFeed(xml: string, base: URL, section?: Set<string>): FeedPosts {
  const result = feedDocument(xml, base, section)
  if (!result.usable) throw Error('No usable entries')
  return result.posts
}

export function feedDocument(xml: string, base: URL, section?: Set<string>) {
  if (xml.trimStart().startsWith('{')) return jsonDocument(xml, base, section)
  let format: 'RSS' | 'Atom' = 'RSS'
  const elements = rules.summaries.get(base.hostname)?.literalElements
  const literal = elements && new RegExp('<(?=(?:' + elements.join('|') + ')>)', 'gi')
  let categories: string[] = []
  const { record, finish } = collector(base, section)
  const parser = new SaxesParser()
  const stack: { name: string; url: URL }[] = []
  let item: Record<string, string | undefined> | undefined
  let depth = 0
  let entries = 0
  parser.on('doctype', () => {
    throw Error('DTD forbidden')
  })
  parser.on('opentag', ({ name, attributes }) => {
    name = name.toLowerCase()
    if (!stack.length) {
      if (name === 'feed') format = 'Atom'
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
      categories = []
      item = {}
      depth = stack.length
    } else if (item && stack.length === depth + 1 && name === 'category') {
      item.category = attributes.term
    } else if (
      item &&
      stack.length === depth + 1 &&
      name === 'link' &&
      attributes.href &&
      (!attributes.rel || attributes.rel === 'alternate')
    ) {
      item.link = articleUrl(attributes.href, url)?.href
    }
  })
  function add(chunk: string) {
    if (!item || stack.length <= depth) return
    const field = stack[depth].name
    if (field === 'author' && stack[depth + 1] && stack[depth + 1].name !== 'name') return
    if (
      [
        'title',
        'link',
        'description',
        'abstract',
        'author',
        'dc:creator',
        'comments',
        'category',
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
    if (!node || !item) return
    if (
      stack.length === depth &&
      node.name === 'category' &&
      item.category &&
      categories.length < 64
    )
      categories.push(item.category.trim().slice(0, 128))
    if (
      stack.length === depth &&
      (node.name === 'author' || node.name === 'dc:creator') &&
      item[node.name]
    )
      item[node.name] += ', '
    if (stack.length !== depth - 1) return
    const title = plain(literal ? item.title?.replace(literal, '&lt;') : item.title, 300)
    const url = articleUrl(
      item.link || (/^https?:\/\//i.test(item.guid ?? '') ? item.guid : ''),
      node.url
    )
    const date = Date.parse(item.pubdate || item.published || item.updated || item['dc:date'] || '')
    const description = item.summary || item.abstract || item.description
    // RSS author often embeds a mailbox. Keep the display name only.
    const author = plain(
      (item['dc:creator'] || item.author || '')
        .replace(/[^\s<>()]+@[^\s<>()]+/g, '')
        .replace(/[()]/g, ' ')
        .replace(/[,\s]+$/, ''),
      120
    )
    const comments = item.comments
    item = undefined
    record(title, url, date, plain(description, 8192), author, categories, comments)
  })
  parser.write(xml).close()
  return finish(format)
}

function collector(base: URL, section?: Set<string>) {
  let usable = false
  const posts = new Map<string, FeedPosts[number]>()
  function record(
    title: string,
    url: URL | undefined,
    date: number,
    description: string,
    author: string,
    categories: string[],
    comments?: string
  ) {
    if (!title || !url || url.href === base.href || date > Date.now()) return
    usable = true
    if (
      !eligible(url, title) ||
      (url.hostname === base.hostname && !inSection(url, title, categories))
    )
      return
    if (section && !section.has(url.href)) return
    revisionTarget(url)
    // Preserve publisher campaign parameters for outbound navigation while
    // keeping the existing canonical deduplication and saved-state key.
    const publisher = new URL(url)
    if (publisher.href.length > maxUrlLength) return
    const preserve = signed(publisher)
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key)
      if (!preserve && /^(fbclid|gclid)$/i.test(key)) publisher.searchParams.delete(key)
    }
    const published = Number.isFinite(date) ? new Date(date).toISOString() : null
    if (url.href.length > maxUrlLength) return
    const publisherUrl = publisher.href
    const record: FeedPosts[number] = {
      title,
      url: url.href,
      published,
      summary: description,
      ...(author && !/@|https?:|mailto:/i.test(author) ? { author } : {}),
      ...(publisherUrl !== url.href ? { publisherUrl } : {})
    }
    cleanSummary(record, base.hostname, comments)
    if (differentLanguage(base.hostname, record)) return
    const previous = posts.get(record.url)
    if (!previous || (previous.published ?? '') < (published ?? '')) posts.set(record.url, record)
  }
  function finish(format: FeedFormat) {
    return {
      format,
      usable,
      posts: [...posts.values()]
        .sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))
        .slice(0, 20)
    }
  }

  return { record, finish }
}

function jsonDocument(body: string, base: URL, section?: Set<string>) {
  const feed = JSON.parse(body)
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  if (
    !['https://jsonfeed.org/version/1', 'https://jsonfeed.org/version/1.1'].includes(
      feed?.version
    ) ||
    !text(feed.title) ||
    !Array.isArray(feed.items)
  )
    throw Error('Unknown JSON Feed')
  if (feed.items.length > 2048) throw Error('Too many feed entries')
  const { record, finish } = collector(base, section)
  for (const entry of feed.items) {
    if (!text(entry?.id)) continue
    const href =
      text(entry.url) ||
      text(entry.external_url) ||
      (/^https?:\/\//i.test(entry.id) ? entry.id : '')
    const date = Date.parse(text(entry.date_published) || text(entry.date_modified))
    const summary =
      text(entry.summary) || text(entry.content_text) || plain(text(entry.content_html), 8192)
    const authors = entry.authors ?? [entry.author]
    const author = Array.isArray(authors)
      ? authors
          .slice(0, 8)
          .map((a) => text(a?.name))
          .filter(Boolean)
          .join(', ')
          .slice(0, 120)
      : ''
    const tags = Array.isArray(entry.tags) ? entry.tags.slice(0, 64).map(text) : []
    record(
      text(entry.title).slice(0, 300),
      articleUrl(href, base),
      date,
      summary.slice(0, 8192),
      author,
      tags
    )
  }
  return finish('JSON Feed')
}

export async function fetchFeed(
  href: string,
  previous?: Validators,
  signal?: AbortSignal,
  subscription?: (links: string[]) => void
) {
  const { bytes, url, validators, unchanged, linkHeader } = await download(
    new URL(href),
    'feed',
    3,
    signal,
    previous
  )
  if (rules.blocked(url.href)) throw Error('Excluded feed')
  if (unchanged) return { validators, posts: undefined }
  const body = new TextDecoder().decode(bytes)
  const adapter = rules.adapters.get(href)
  if (subscription && !adapter && htmlPage(body)) {
    subscription(scanPage(body, url, linkHeader).links)
    return { validators, posts: undefined }
  }
  if (adapter?.datedIndex) return { validators, posts: datedPosts(body, href, adapter.datedIndex) }
  const section = adapter?.sectionIndex
  let allowed: Set<string> | undefined
  if (section) {
    const page = await download(new URL(section.url), 'discovery', 3, signal)
    allowed = sectionLinks(new TextDecoder().decode(page.bytes), section)
  }
  return { validators, posts: parseFeed(body, url, allowed) }
}

type DiscoveryOptions = {
  hints?: string[]
  misses?: number
  known?: (url: string) => 'ready' | 'unavailable' | undefined
}

type Match = { link: string; posts: FeedPosts; validators: Validators } | { link: string }

export const commonPaths = [
  'feed',
  'rss.xml',
  'atom.xml',
  'feed.xml',
  'rss',
  'index.xml',
  'feed.atom',
  'atom',
  'rss/',
  'feed/',
  'feeds/posts/default',
  'blog/rss.xml',
  'feed.json'
]

export async function discoverFeed(
  href: string,
  single: boolean,
  options: DiscoveryOptions = {}
): Promise<Match | undefined> {
  const page = new URL(href)
  page.protocol = 'https:'
  page.hash = ''
  if (rules.blocked(page.href)) return
  const deadline = AbortSignal.timeout(45000)
  const signal = () => AbortSignal.any([deadline, AbortSignal.timeout(25000)])
  const visited = new Set([page.href])
  let probes = 0
  let temporary: unknown

  async function tryLinks(links: string[], nested = false): Promise<Match | undefined> {
    const children: string[] = []
    for (const link of links) {
      if (visited.has(link) || rules.blocked(link)) continue
      visited.add(link)
      const known = options.known?.(link)
      if (known === 'ready') return { link }
      if (known || probes >= 6) continue
      deadline.throwIfAborted()
      probes++
      try {
        const result = await fetchFeed(
          link,
          undefined,
          signal(),
          nested ? undefined : (urls) => children.push(...urls)
        )
        if (result.posts?.some((post) => post.published))
          return { link, posts: result.posts, validators: result.validators }
      } catch (error) {
        if (error instanceof HttpError && (error.status === 429 || error.retryAfter)) throw error
        if (
          (error instanceof HttpError && error.status >= 500) ||
          (error instanceof Error && (error.name === 'TimeoutError' || 'code' in error))
        )
          temporary = error
      }
    }
    if (children.length && probes < 6) return tryLinks(children, true)
  }

  // Metadata often saw the publisher's alternate link before this job was due.
  if (options.hints?.length) {
    const hints = options.hints.filter((link) => {
      const url = safeUrl(link)
      return url && domain(url) === domain(page)
    })
    const found = await tryLinks(hints)
    if (found) return found
  }

  async function inspect(target: URL) {
    const { url, bytes, validators, linkHeader } = await download(target, 'discovery', 3, signal())
    if (rules.blocked(url.href)) return { url, found: undefined, archive: undefined }
    visited.add(url.href)
    const content = new TextDecoder().decode(bytes)
    if (
      content.trimStart().startsWith('{') ||
      /<(?:rss|feed|rdf:rdf)\b/i.test(content.slice(0, 1024))
    ) {
      try {
        const posts = parseFeed(content, url)
        if (posts.some((post) => post.published))
          return { url, found: { link: target.href, posts, validators } }
      } catch {}
    }
    const { links, archive } = scanPage(content, url, linkHeader)
    return { url, found: await tryLinks(links), archive }
  }
  let base = page
  try {
    const result = await inspect(page)
    if (result.found) return result.found
    base = result.url
    // Only follow one explicitly linked archive, never crawl arbitrary navigation.
    if (single && result.archive && !visited.has(result.archive) && probes < 6) {
      const archive = await inspect(new URL(result.archive))
      if (archive.found) return archive.found
    }
  } catch (error) {
    if (!(error instanceof HttpError) || error.retryAfter || ![404, 410].includes(error.status))
      throw error
  }

  // Rotate small sets of guesses. Keep them scoped to the collection on shared hosts.
  if (
    !base.search &&
    (base.pathname === '/' ||
      single ||
      /\/(?:blog|news|articles|posts|research|engineering)\/?$/i.test(base.pathname))
  ) {
    const root = new URL(base)
    root.pathname = root.pathname.replace(/\/?$/, '/')
    const start = ((options.misses ?? 0) % Math.ceil(commonPaths.length / 4)) * 4
    const found = await tryLinks(
      commonPaths.slice(start, start + 4).map((path) => new URL(path, root).href)
    )
    if (found) return found
  }
  if (temporary) throw temporary
}
