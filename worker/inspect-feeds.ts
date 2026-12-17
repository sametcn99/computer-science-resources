import {
  inspectionUrl,
  type Inspection,
  type Discovery,
  type FeedCandidate
} from '../shared/inspection'
import { domain } from '../shared/public-destination'
import { download, HttpError, type InspectionGuard } from './download'
import { commonPaths, feedDocument, htmlPage, scanPage } from './rss/feeds'

class DuplicateFeed extends Error {}
type Review = (url: URL) => Promise<Inspection>
export type Probe = (
  url: URL,
  mode: 'discovery' | 'feed',
  signal: AbortSignal,
  guard: InspectionGuard
) => Promise<Pick<Awaited<ReturnType<typeof download>>, 'bytes' | 'linkHeader' | 'url'>>
const probe: Probe = (url, mode, signal, guard) => download(url, mode, 2, signal, undefined, guard)

function restriction(p: Inspection) {
  return p.excluded
    ? 'CSBuddy exclusion'
    : p.rssOptOut
      ? 'CSBuddy-RSS: no'
      : (p.match ?? 'Restricted by robots.txt')
}

export async function findFeeds(
  page: URL,
  review: Review,
  signal: AbortSignal,
  read = probe
): Promise<Discovery> {
  signal.throwIfAborted()
  const deadline = new Promise<never>((_, reject) =>
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  )
  const feeds: FeedCandidate[] = []
  const pages: string[] = []
  const visited = new Set<string>()
  const origin = domain(page)
  const resolved = new Set<string>()
  // Bound policy lookups as well as downloads on sites with many subdomains.
  const hosts = new Set([page.hostname])
  async function access(url: URL) {
    signal.throwIfAborted()
    if (stopped || (!hosts.has(url.hostname) && hosts.size >= 3)) throw Error('Check limit')
    hosts.add(url.hostname)
    return Promise.race([review(url), deadline])
  }
  let remaining = 6
  let stopped = false
  let partial = false
  const decoder = new TextDecoder()
  async function inspect(
    target: URL,
    kind: 'page' | 'link' | 'guess',
    format?: FeedCandidate['format']
  ) {
    if (visited.has(target.href)) return
    visited.add(target.href)
    const item: FeedCandidate = { url: target.href, format, access: 'unknown', status: 'linked' }
    const advertised = kind === 'link'
    if (advertised) feeds.push(item)
    const guard: InspectionGuard = async (url) => {
      signal.throwIfAborted()
      if (domain(url) !== origin || !inspectionUrl(url.href)) throw Error('Unsupported address')
      if (resolved.has(url.href)) throw new DuplicateFeed()
      const p = await access(url)
      if (!p.rss) {
        item.access = 'blocked'
        item.reason = restriction(p)
        throw Error('Restricted')
      }
      if (stopped || remaining <= 0) {
        partial = true
        throw Error('Budget exhausted')
      }
      remaining--
      return p
    }
    try {
      const policy = await access(target)
      if (!policy.rss) {
        item.access = 'blocked'
        item.reason = restriction(policy)
        if (kind !== 'link') partial = true
        return
      }
      item.access = 'allowed'
      if (stopped || signal.aborted || remaining <= 0) {
        partial = true
        return
      }
      const result = await Promise.race([
        read(target, kind === 'page' ? 'discovery' : 'feed', signal, guard),
        deadline
      ])
      const { url, linkHeader } = result
      visited.add(url.href)
      const body = decoder.decode(result.bytes)
      if (
        body.trimStart().startsWith('{') ||
        /<(?:rss|feed|rdf:rdf)\b/i.test(body.slice(0, 4096))
      ) {
        try {
          const doc = feedDocument(body, url)
          resolved.add(url.href)
          item.format = doc.format
          item.status = 'verified'
          if (!doc.posts.some((post) => post.published))
            item.reason = 'No eligible dated posts found.'
          if (!advertised) feeds.push(item)
          return
        } catch {
          /* A page can contain XML examples. Look for advertised links below. */
        }
      }
      if (advertised) item.status = 'invalid'
      if (kind === 'page' || htmlPage(body)) {
        const scan = scanPage(body, url, linkHeader, true)
        if (kind === 'page') return { url, ...scan }
        if (scan.links.some((href) => inspectionUrl(href))) {
          if (advertised) feeds.pop()
          pages.push(target.href)
          return { url, ...scan }
        }
      }
    } catch (error) {
      if (error instanceof DuplicateFeed) {
        if (advertised) feeds.pop()
        return
      }
      if (error instanceof HttpError && (error.status === 429 || error.retryAfter)) stopped = true
      if (item.access !== 'blocked') {
        if (!(kind === 'guess' && error instanceof HttpError && [404, 410].includes(error.status)))
          partial = true
        item.status = 'unavailable'
        if (error instanceof HttpError) item.reason = 'HTTP ' + error.status
      }
    }
  }
  let result = await inspect(page, 'page')
  if (!result)
    return { feeds, state: feeds.length ? 'complete' : signal.aborted ? 'partial' : 'unavailable' }
  const archive = result.archive && inspectionUrl(result.archive)
  if (!result.links.length && archive && !visited.has(archive.href) && !stopped) {
    result = (await inspect(archive, 'page')) ?? result
  }
  let candidates = 0
  async function follow(scan: ReturnType<typeof scanPage>, nested = false) {
    const children: ReturnType<typeof scanPage>[] = []
    for (const href of scan.links) {
      const link = inspectionUrl(href)
      if (!link || visited.has(link.href)) continue
      if (candidates >= 8) {
        partial = true
        break
      }
      candidates++
      const child = await inspect(link, 'link', scan.formats.get(href))
      if (child) {
        if (!nested) children.push(child)
        else if (child.links.some((h) => !visited.has(h))) partial = true
      }
    }
    for (const child of children) await follow(child, true)
  }
  await follow(result)
  // Never report a guessed URL as a feed without parsing its XML.
  const root = new URL(result.url)
  if (
    !result.links.length &&
    !feeds.length &&
    !root.search &&
    (root.pathname === '/' ||
      /\/(blog|news|articles|posts|research|engineering)\/?$/i.test(root.pathname))
  ) {
    root.pathname = root.pathname.replace(/\/?$/, '/')
    for (const path of [...commonPaths.slice(0, 4), 'feed.json']) {
      if (stopped || signal.aborted || remaining <= 0) break
      const child = await inspect(new URL(path, root), 'guess')
      if (child) await follow(child, true)
    }
  }
  return {
    feeds,
    ...(pages.length ? { pages } : {}),
    state: partial || stopped || signal.aborted ? 'partial' : 'complete'
  }
}
