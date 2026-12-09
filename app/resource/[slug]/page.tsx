import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ChevronRight, Globe, ArrowRight } from 'lucide-react'
import { all, sections, previews } from '../../catalog'
import { resources, similarResources, detailTitle } from '../../recommendations'
import { resourcePath, origin } from '../../shared'
import { Mark } from '../../mark'
import { Card, Shell, DetailActions } from '../../library'

type Props = { params: Promise<{ slug: string }> }
export const dynamicParams = false
export function generateStaticParams() {
  return all.map(({ slug }) => ({ slug }))
}
async function resolve({ params }: Props) {
  const resource = resources.get((await params).slug)
  if (!resource) notFound()
  return resource
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { row } = await resolve(props)
  const title = detailTitle(row) + ' | CS Resources'
  const description = row.description
  const url = resourcePath(row)
  const images = [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'CS Resources' }]
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'CS Resources', url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images }
  }
}

export default async function Detail(props: Props) {
  const resource = await resolve(props)
  const { row, topics, host, summary } = resource
  const preview = previews[row.url]
  const sourceTitle =
    preview?.title.toLowerCase() !== row.name.toLowerCase() ? preview?.title : undefined
  const sourceText = preview?.description !== row.description ? preview?.description : undefined
  const related = similarResources(resource)
  const section = sections.find((s) => s.id === row.category)!
  const path = resourcePath(row)
  const crumbs = [
    { name: 'All resources', path: '/' },
    { name: section.name, path: '/resources/' + row.category },
    { name: row.name, path }
  ]
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ItemPage',
    url: origin + path,
    name: row.name,
    description: row.description,
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: origin + crumb.path
      }))
    },
    mainEntity: {
      '@type': 'LearningResource',
      name: row.name,
      url: row.url,
      description: summary,
      about: topics.map((t) => t.name),
      ...(row.price === 'freemium' ? {} : { isAccessibleForFree: row.price === 'free' })
    },
    relatedLink: related.map((r) => origin + resourcePath(r))
  }
  return (
    <Shell
      collection={{ base: path, category: row.category, topic: topics[0].id }}
      sections={sections}
      total={all.length}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.slice(0, -1).map((crumb) => (
          <a key={crumb.path} href={crumb.path}>
            {crumb.name}
            <ChevronRight />
          </a>
        ))}
        <span aria-current="page">{row.name}</span>
      </nav>
      <article className="profile">
        <div className="profile-top">
          <div className="identity">
            <div className="mark">
              <Mark row={row} />
            </div>
            <div>
              <div className="heading">
                <h1>{row.name}</h1>
                <span className={'badge ' + row.price}>{row.price}</span>
              </div>
              <div className="host">
                <Globe />
                {host}
              </div>
            </div>
          </div>
          <DetailActions row={row} />
        </div>
        <p>{summary}</p>
        {preview && (sourceTitle || sourceText) && (
          <details className="source-preview">
            <summary>
              <ChevronRight />
              Source preview
            </summary>
            <div>
              {preview.site && preview.site !== row.name && preview.site !== sourceTitle && (
                <small dir="auto">{preview.site}</small>
              )}
              {sourceTitle && <strong dir="auto">{sourceTitle}</strong>}
              {sourceText && <p dir="auto">{sourceText}</p>}
            </div>
          </details>
        )}
        <nav className="topics" aria-label="Topics">
          {topics.map((t) => (
            <a href={t.path} key={t.path}>
              {t.name}
              <ChevronRight />
            </a>
          ))}
        </nav>
      </article>
      {related.length > 0 && (
        <section aria-labelledby="similar">
          <div className="similar-heading">
            <h2 id="similar">Similar resources</h2>
            <a href={topics[0].path}>
              View topic <ArrowRight />
            </a>
          </div>
          <ul className="results grid">
            {related.map((r) => (
              <Card
                related
                row={r}
                section={sections.find((s) => s.id === r.category)!}
                key={r.url}
              />
            ))}
          </ul>
        </section>
      )}
    </Shell>
  )
}
