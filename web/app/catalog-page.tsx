import { liveRanks } from './live-metadata'
import { popularPicks, popularPicksByPrice } from '../../shared/popular'
import { collectionCopy, schemaPage } from './seo'
import { sourceHost } from '../../shared/source-runs'
import { notFound, redirect } from 'next/navigation'
import { facets } from '../../shared/catalog-facets'
import { legacyPages, pages, sections, summaries } from './catalog'
import Archive from './archive'

type Props = { params: Promise<{ path: string[] }> }
export async function resolve({ params }: Props) {
  const path = '/' + (await params).path.join('/')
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
export async function CatalogPage({
  variant,
  ...props
}: Props & { variant?: 'private' | 'sorted' }) {
  const entry = await resolve(props)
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
  if (c.price && c.availablePrices?.length !== 1)
    crumbs.push({ name: c.price, path: c.pricePaths?.[c.price] ?? c.base })
  if (page > 1) crumbs.push({ name: 'Page ' + page, path: canonical })
  const schema = {
    ...schemaPage(path, canonical, title, description, crumbs),
    '@type': 'CollectionPage',
    name
  }
  return (
    <Archive
      schema={schema}
      variant={variant}
      continuation={
        entry.window.end < catalogRows.length &&
        sourceHost(catalogRows[entry.window.end].url) === sourceHost(rows.at(-1)!.url)
          ? sourceHost(rows.at(-1)!.url)
          : undefined
      }
      key={path}
      collection={collection}
      initialRows={rows.map((r) => ({ ...r, labels: facets(r, summaries.get(r.url)) }))}
      initialWindow={entry.window}
      rowCount={catalogRows.length}
      page={page}
      sections={sections}
      total={pages.get('/')!.collection.rows.length}
    />
  )
}
