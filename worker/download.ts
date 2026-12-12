import { parse } from 'tldts'
import ipaddr from 'ipaddr.js'
export function publicAddress(address: string) {
  return ipaddr.IPv4.isValid(address) && ipaddr.parse(address).range() === 'unicast'
}

export function domain(url: URL) {
  const { domain, isIcann, isPrivate } = parse(url.hostname, { allowPrivateDomains: true })
  return isIcann || isPrivate ? domain : null
}

export type Validators = { etag: string | null; modified: string | null }
export class HttpError extends Error {
  constructor(
    public status: number,
    public retryAfter: string | null
  ) {
    super('HTTP ' + status)
  }
}

export const maxUrlLength = 4096

// Resolve once and pin the TLS socket to that public address. Callers handle redirects.
export async function publicFetch(
  url: URL,
  signal: AbortSignal,
  mode: boolean | 'discovery' | 'feed' | 'ranks',
  validators?: Validators
) {
  const feed = mode === 'feed'
  const image = mode === true
  const address = await publicDestination(url, signal)
  return fetch(address, {
    signal,
    redirect: 'manual',
    proxy: false,
    tls: { serverName: url.hostname },
    headers: {
      ...(validators?.etag ? { 'If-None-Match': validators.etag } : {}),
      ...(validators?.modified ? { 'If-Modified-Since': validators.modified } : {}),
      host: url.hostname,
      'user-agent': 'CSBuddyPreview/1.0 (+https://github.com/sametcn99/computer-science-resources)',
      accept:
        mode === 'ranks'
          ? 'text/plain, text/csv'
          : feed
            ? 'application/rss+xml, application/atom+xml, application/xml, text/xml'
            : image
              ? 'image/*'
              : mode === 'discovery'
                ? 'text/html, application/rss+xml, application/atom+xml, application/xml, text/xml'
                : 'text/html'
    }
  })
}

export async function download(
  url: URL,
  mode: boolean | 'discovery' | 'feed' = false,
  redirects = 3,
  signal = AbortSignal.timeout(5500),
  validators?: Validators
): Promise<{
  url: URL
  bytes: Uint8Array
  validators: Validators
  unchanged: boolean
  linkHeader?: string
}> {
  const image = mode === true
  const response = await publicFetch(url, signal, mode, validators)
  const received = {
    etag: response.headers.get('etag'),
    modified: response.headers.get('last-modified')
  }
  if (response.status === 304 && (validators?.etag || validators?.modified)) {
    return {
      url,
      bytes: new Uint8Array(),
      validators: {
        etag: received.etag ?? validators.etag,
        modified: received.modified ?? validators.modified
      },
      unchanged: true
    }
  }
  const location = response.headers.get('location')
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel()
    if (redirects && [301, 302, 303, 307, 308].includes(response.status) && location) {
      const next = new URL(location, url)
      if (image || domain(next) === domain(url)) return download(next, mode, redirects - 1, signal)
    }
    throw new HttpError(response.status, response.headers.get('retry-after'))
  }
  // RSS links may be in the page footer. Metadata still only needs the head.
  const discovery = mode === 'discovery'
  const feed =
    mode === 'feed' ||
    (discovery &&
      /^(?:application\/(?:rss\+|atom\+|rdf\+)?|text\/)xml\b/i.test(
        response.headers.get('content-type') ?? ''
      ))
  const limit = feed ? 3 * 1024 * 1024 : image || discovery ? 512 * 1024 : 192 * 1024
  const chunks: Uint8Array[] = []
  const decoder = new TextDecoder()
  let size = 0
  let tail = ''
  for await (const chunk of response.body) {
    size += chunk.byteLength
    if (size > limit && (feed || image)) throw Error(feed ? 'Large feed' : 'Large icon')
    chunks.push(chunk)
    if (!feed && size >= limit) break
    if (mode === false) {
      const text = tail + decoder.decode(chunk, { stream: true })
      if (/<\/head\s*>/i.test(text)) break
      tail = text.slice(-32)
    }
  }
  return {
    url,
    validators: received,
    unchanged: false,
    linkHeader: response.headers.get('link')?.slice(0, 8192),
    bytes: new Uint8Array(Bun.concatArrayBuffers(chunks)).subarray(0, limit)
  }
}

export async function publicDestination(url: URL, signal: AbortSignal) {
  if (
    url.href.length > maxUrlLength ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !domain(url)
  )
    throw Error('Invalid destination')

  signal.throwIfAborted()
  const [resolved] = await Bun.dns.lookup(url.hostname, { family: 4, backend: 'system' })
  if (!resolved || !publicAddress(resolved.address)) throw Error('Non-public address')
  const address = new URL(url)
  address.hostname = resolved.address
  return address
}
