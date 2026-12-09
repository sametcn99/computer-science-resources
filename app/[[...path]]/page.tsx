import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { pages, sections } from '../catalog'
import { origin, pageSize, resourcePath } from '../shared'
import Archive from '../archive'

type Props = { params: Promise<{ path?: string[] }> }
export const dynamicParams = false
export function generateStaticParams() {
  return [...pages.keys()].map((path) => ({ path: path.split('/').filter(Boolean) }))
}
async function resolve({ params }: Props) {
  const path = '/' + ((await params).path ?? []).join('/')
  const entry = pages.get(path)
  if (!entry) notFound()
  const { collection: c, page } = entry
  const name =
    c.base === '/'
      ? 'Computer Science Resources'
      : c.price
        ? c.price[0].toUpperCase() + c.price.slice(1) + ' ' + c.title
        : c.title
  const suffix = page > 1 ? ' – Page ' + page : ''
  return { ...entry, path, name: name + suffix, description: c.description + suffix }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { name, canonical, description, collection: c } = await resolve(props)
  const title = name + (c.base === '/' ? ' | Coding Practice & Courses' : ' | CS Resources')
  const images = [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'CS Resources' }]
  return {
    title,
    description,
    alternates: { canonical },
    robots: c.saved || !c.rows.length ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'website',
      siteName: 'CS Resources',
      url: canonical,
      title,
      description,
      images
    },
    twitter: { card: 'summary_large_image', title, description, images }
  }
}
export default async function Page(props: Props) {
  const { collection: c, page, path, name, description } = await resolve(props)
  const rows = c.rows.slice((page - 1) * pageSize, page * pageSize)
  const crumbs = [{ name: 'All resources', url: origin + '/' }]
  if (c.category)
    crumbs.push({
      name: sections.find((s) => s.id === c.category)!.name,
      url: origin + '/resources/' + c.category
    })
  if (c.topic)
    crumbs.push({ name: c.title, url: origin + '/resources/' + c.category + '/' + c.topic })
  if (c.price) crumbs.push({ name: c.price, url: origin + c.base })
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: origin + path,
    isPartOf: { '@type': 'WebSite', name: 'CS Resources', url: origin + '/' },
    breadcrumb:
      crumbs.length > 1
        ? {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((crumb, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: crumb.name,
              item: crumb.url
            }))
          }
        : undefined,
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
      )}
      <Archive
        key={path}
        collection={c}
        page={page}
        sections={sections}
        total={pages.get('/')!.collection.rows.length}
      />
    </>
  )
}
