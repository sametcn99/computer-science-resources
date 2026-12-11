import { liveRanks } from '../live-metadata'
import { popularPicks, popularPicksByPrice } from '../../../shared/popular'
import { collectionCopy, metadataFor, schemaPage } from '../seo'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { pages, sections } from '../catalog'
import { origin, resourcePath } from '../shared'
import Archive from '../archive'

type Props = { params: Promise<{ path?: string[] }> }
export const revalidate = 300
export const dynamicParams = false
export function generateStaticParams() {
  return [...pages.keys()].map((path) => ({ path: path.split('/').filter(Boolean) }))
}
async function resolve({ params }: Props) {
  const path = '/' + ((await params).path ?? []).join('/')
  const entry = pages.get(path)
  if (!entry) notFound()
  const { collection: c, page } = entry
  return { ...entry, path, ...collectionCopy(c, page) }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const entry = await resolve(props)
  return metadataFor({ ...entry, noindex: entry.collection.saved || !entry.rows.length })
}
export default async function Page(props: Props) {
  const {
    collection: c,
    page,
    path,
    canonical,
    name,
    title,
    description,
    rows
  } = await resolve(props)
  const crumbs = [{ name: 'All resources', path: '/' }]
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
  if (c.topic && (c.price || c.topics!.length > 1))
    crumbs.push({ name: c.title, path: '/resources/' + c.category + '/' + c.topic })
  if (c.price) crumbs.push({ name: c.price, path: c.base })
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
      {!c.saved && rows.length > 0 && (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
      )}
      <Archive
        key={path}
        collection={collection}
        initialRows={c.saved ? [] : rows}
        rowCount={catalogRows.length}
        page={page}
        sections={sections}
        total={pages.get('/')!.collection.rows.length}
      />
    </>
  )
}
