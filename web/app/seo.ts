import type { CatalogPage } from '../../shared/catalog'
import type { Metadata } from 'next'
import { priceLabels } from '../../data/pricing.json'
import { searchTitles, type Collection } from './catalog'
import { origin, pagePath, siteName, type Entry } from './shared'
import { socialImages } from './social'

const fullName = 'Computer Science Resources'
const website = {
  '@type': 'WebSite',
  '@id': origin + '/#website',
  url: origin + '/',
  name: siteName,
  alternateName: fullName,
  inLanguage: 'en'
}

const sentence = new Intl.Segmenter('en', { granularity: 'sentence' })
const list = new Intl.ListFormat('en', { type: 'conjunction' })
function branded(subject: string) {
  return subject.length <= 49 ? subject + ' | ' + siteName : subject
}

export function resourceCopy(row: Entry, summary: string) {
  const name = row.name.trim()
  const topic = row.topic
  const contextual = name + ' – ' + topic
  const title =
    searchTitles.get(row.url) ??
    branded(
      contextual.length <= 64 && !name.toLowerCase().includes(topic.toLowerCase())
        ? contextual
        : name
    )
  // Prefer whole sentences visible on the page. Never cut through a word or a course name.
  let description = ''
  for (const { segment } of sentence.segment(summary)) {
    if ((description + segment).trim().length > 165) break
    description += segment
  }
  description = description.trim()
  if (description.length < 75) {
    const short = row.description.trim()
    const prefix = short.toLowerCase().startsWith(name.toLowerCase()) ? '' : name + ' — '
    description = prefix.length + short.length <= 165 ? prefix + short : short
  }
  if (row.accessCheck?.status === 'unconfirmed')
    description = 'Access unconfirmed for ' + name + '. ' + row.description
  return { title, description }
}

export function collectionCopy(c: Collection, page: number, window: CatalogPage['window']) {
  const home = c.base === '/'
  const price = c.price ? priceLabels[c.price] + ' ' : ''
  // A study path is one example inside a larger collection.
  const subject = home ? fullName : price + (c.searchTitle ?? c.title)
  const suffix = page > 1 ? ' – Page ' + page : ''
  const name = subject + suffix
  const title = home ? name + ' | ' + siteName : branded(name)
  const rows = c.rows.slice(window.start, window.end)
  let description = c.description
  if (!rows.length)
    description = 'No results for ' + subject + '. Browse all price options for ' + c.title + '.'
  else if (page > 1 || c.price) {
    const group = home
      ? 'computer science resources'
      : price.toLowerCase() + (c.searchTitle ?? c.title)
    const range = page > 1 ? 'Page ' + page + ' of ' + window.pageCount + ' for ' : 'Browse '
    const intro = range + group
    const examples: string[] = []
    for (const r of rows) {
      if (examples.length === 3) break
      if (intro.length + list.format([...examples, r.name]).length < 147) examples.push(r.name)
    }
    description = examples.length
      ? intro + ', including ' + list.format(examples) + '.'
      : intro + '.'
    if (rows.length === 1 && c.price && page === 1) {
      const only = rows[0]
      const specific = price + 'option for ' + c.title + ' — ' + only.name + '. ' + only.description
      if (specific.length <= 165) description = specific
    }
  }
  if (page === 1 && c.price && rows.length && c.guide) description = c.guide.description
  return { name, title, description, rows }
}

type PageInfo = {
  path: string
  canonical: string
  title: string
  description: string
  noindex?: boolean
  collection?: Collection
  window?: CatalogPage['window']
  page?: number
}
export function metadataFor({
  path,
  canonical,
  title,
  description,
  noindex,
  collection,
  window,
  page = 1
}: PageInfo): Metadata {
  const images = socialImages(path, title)
  const url = new URL(canonical, origin).href
  const base = page === 1 ? canonical : canonical.replace(/\/page\/\d+$/, '') || '/'
  const pagination =
    collection && !noindex
      ? {
          previous: page > 1 ? pagePath(base, page - 1) : undefined,
          next: window && window.end < collection.rows.length ? pagePath(base, page + 1) : undefined
        }
      : undefined
  return {
    title,
    description,
    pagination,
    alternates: { canonical: url },
    robots: noindex
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          'max-image-preview': 'large',
          'max-snippet': -1,
          'max-video-preview': -1
        },
    openGraph: { type: 'website', siteName, locale: 'en_US', url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images }
  }
}

export function schemaPage(
  path: string,
  canonical: string,
  title: string,
  description: string,
  crumbs: { name: string; path: string }[]
) {
  const url = new URL(canonical, origin).href
  const image = socialImages(path, title)[0]
  return {
    '@context': 'https://schema.org',
    '@id': url + '#webpage',
    url,
    description,
    inLanguage: 'en',
    isPartOf: website,
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: image.url,
      width: image.width,
      height: image.height
    },
    breadcrumb:
      crumbs.length > 1
        ? {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((crumb, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: crumb.name,
              item: new URL(crumb.path, origin).href
            }))
          }
        : undefined
  }
}
