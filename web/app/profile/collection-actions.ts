import { link, type Settings, type Reference } from './local'
import type { Material } from './model'

export function sharedSelection(
  urls: string[],
  entries: Map<string, Reference>,
  personal = new Set<string>()
) {
  const params = new URLSearchParams()
  let posts = 0
  let skipped = 0
  for (const url of urls) {
    const item = personal.has(url) ? undefined : entries.get(url)
    if (item?.kind === 'resource' && item.slug) params.append('item', item.slug)
    else if (item?.kind === 'post' && link.safeParse(url).success) {
      params.append('post', JSON.stringify([url, item.name]))
      posts++
    } else skipped++
  }
  return { fragment: params.toString(), skipped, posts, size: params.size }
}

export function sharedEntries(parts: [string, string][], rows?: Material[]) {
  const resources = new Map(rows?.map((r) => [r.slug, r]))
  const selected = new Map<string, Reference>()
  for (const [key, value] of parts) {
    if (key === 'item') {
      const resource = resources.get(value)
      if (resource) selected.set(resource.url, { ...resource, kind: 'resource' })
    } else if (key === 'post' && value.length <= 7000) {
      try {
        const pair: unknown = JSON.parse(value)
        if (!Array.isArray(pair) || pair.length !== 2) continue
        const [url, name] = pair
        if (
          !link.safeParse(url).success ||
          typeof name !== 'string' ||
          !name.trim() ||
          name.length > 4096 ||
          selected.has(url)
        )
          continue
        selected.set(url, { url, name, kind: 'post', topic: new URL(url).hostname })
      } catch {
        // Skip malformed entries without interrupting the preview.
      }
    }
  }
  return [...selected.values()]
}

export function transferItems(
  prefs: Settings,
  from: string,
  to: string,
  urls: string[],
  move: boolean
) {
  const source = prefs.collections.find((c) => c.name === from)
  if (!source || from === to || !prefs.collections.some((c) => c.name === to)) return prefs
  const picked = new Set(urls)
  const batch = source.urls.filter((url) => picked.has(url))
  return {
    ...prefs,
    collections: prefs.collections.map((c) => {
      if (c.name === to) return { ...c, urls: [...new Set([...c.urls, ...batch])] }
      if (move && c === source) return { ...c, urls: c.urls.filter((u) => !picked.has(u)) }
      return c
    })
  }
}
export function reorder(urls: string[], url: string, delta: -1 | 1) {
  const from = urls.indexOf(url),
    to = from + delta
  if (from < 0 || to < 0 || to >= urls.length) return urls
  const next = [...urls]
  next.splice(from, 1)
  next.splice(to, 0, url)
  return next
}

function plain(value: string) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\[\]*_\x60])/g, '\\$1')
}
export function markdown(
  collection: Settings['collections'][number],
  items: Map<string, Reference>
) {
  return [
    '# ' + plain(collection.name),
    '',
    ...collection.urls.map(
      (url) =>
        '- [' +
        plain(items.get(url)?.name ?? url) +
        '](<' +
        new URL(url).href.replaceAll('>', '%3E').replaceAll('<', '%3C') +
        '>)'
    ),
    ''
  ].join('\n')
}
