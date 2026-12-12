import { liveRanks } from '../live-metadata'
import { popularPicks, popularPicksByPrice } from '../../../shared/popular'
import { collectionCopy, metadataFor, schemaPage } from '../seo'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { legacyPages, pages, sections } from '../catalog'
import { origin, resourcePath } from '../shared'
import { HomePage, homeInfo } from '../home'
import Archive from '../archive'

type Props = { params: Promise<{ path?: string[] }> }
export const revalidate = 300
export const dynamicParams = false
export function generateStaticParams() {
  return ['/resources', ...pages.keys(), ...legacyPages.keys()].map((path) => ({
    path: path.split('/').filter(Boolean)
  }))
}
async function resolve({ params }: Props) {
  const path = '/' + ((await params).path ?? []).join('/')
  if (path === '/') return null
  const destination = legacyPages.get(path)
  if (destination) redirect(destination)
  // Keep the catalog and JSON API's global collection identifier stable.
  const entry = pages.get(path === '/resources' ? '/' : path)
  if (!entry?.collection.rows.length) notFound()
  const { collection: c, page } = entry
  return {
    ...entry,
    canonical: entry.canonical === '/' ? '/resources' : entry.canonical,
    path,
    ...collectionCopy(c, page, entry.window)
  }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const entry = await resolve(props)
  return metadataFor(entry ?? homeInfo)
}
export default async function Page(props: Props) {
  const entry = await resolve(props)
  if (!entry) return <HomePage />
  const { collection: c, page, path, canonical, name, title, description, rows } = entry
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'All resources', path: '/resources' }
  ]
  const { rows: catalogRows, ...collection } = c
  const ranks = page === 1 && c.picks?.length ? liveRanks() : undefined
  if (ranks) {
    const global = c.base === '/'
    collection.picks = popularPicks(catalogRows, ranks, global)
    if (c.picksByPrice) collection.picksByPrice = popularPicksByPrice(catalogRows, ranks, global)
  }
  if (c.category)
    crumbs.push({
      name: sections.find((s) => s.id === c.category)!.name,
      path: '/resources/' + c.category
    })
  if (c.parent)
    crumbs.push({ name: c.parent.name, path: '/resources/' + c.category + '/' + c.parent.id })
  if (c.topic && (c.parent || c.topics!.length > 1))
    crumbs.push({ name: c.title, path: '/resources/' + c.category + '/' + c.topic })
  if (c.price && c.availablePrices?.length !== 1) crumbs.push({ name: c.price, path: c.base })
  if (page > 1) crumbs.push({ name: 'Page ' + page, path: canonical })
  const schema = {
    ...schemaPage(path, canonical, title, description, crumbs),
    '@type': 'CollectionPage',
    name,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: rows.length,
      itemListElement: rows.map((r, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: r.name,
        url: origin + resourcePath(r)
      }))
    }
  }
  return (
    <>
      {rows.length > 0 && (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
      )}
      <Archive
        key={path}
        collection={collection}
        initialRows={rows}
        initialWindow={entry.window}
        rowCount={catalogRows.length}
        page={page}
        sections={sections}
        total={pages.get('/')!.collection.rows.length}
      />
    </>
  )
}
