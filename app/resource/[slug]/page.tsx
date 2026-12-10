import { metadataFor, resourceCopy, schemaPage } from '../../seo'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ChevronRight, Globe, ArrowRight } from 'lucide-react'
import { all, sections, previews } from '../../catalog'
import { resources, similarResources } from '../../recommendations'
import { resourcePath, canonicalResourcePath, origin } from '../../shared'
import { Mark } from '../../mark'
import { Card, Shell, DetailActions } from '../../library'
import { posts } from '../../rss/posts'
import { SiteLink } from '../../navigation'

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
  const { row, summary } = await resolve(props)
  return metadataFor({
    ...resourceCopy(row, summary),
    path: resourcePath(row),
    canonical: canonicalResourcePath(row)
  })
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
    ...(section.topics.length > 1 ? [{ name: topics[0].name, path: topics[0].path }] : []),
    { name: row.name, path: canonicalResourcePath(row) }
  ]
  const { title, description } = resourceCopy(row, summary)
  const schema = {
    ...schemaPage(path, canonicalResourcePath(row), title, description, crumbs),
    '@type': 'ItemPage',
    name: row.name,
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
      rssCount={posts.length}
    >
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.slice(0, -1).map((crumb) => (
          <SiteLink key={crumb.path} href={crumb.path}>
            {crumb.name}
            <ChevronRight />
          </SiteLink>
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
            <SiteLink href={t.path} key={t.path}>
              {t.name}
              <ChevronRight />
            </SiteLink>
          ))}
        </nav>
      </article>
      {related.length > 0 && (
        <section aria-labelledby="similar">
          <div className="similar-heading">
            <h2 id="similar">Similar resources</h2>
            <SiteLink href={topics[0].path}>
              View topic <ArrowRight />
            </SiteLink>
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
