import { startingArticles } from '../../../../shared/reading'
import { detailRevision } from '../../../../shared/page-revisions'
import { SourcePreview } from '../../source-preview'
import { metadataFor, resourceCopy, schemaPage } from '../../seo'
import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ChevronRight, Globe, ArrowRight, Info } from 'lucide-react'
import { all, sections, searchTitles, pages, detailMetadata } from '../../catalog'
import { resources, similarResources } from '../../recommendations'
import {
  resourcePath,
  canonicalResourcePath,
  origin,
  repo,
  type ResourceCredit
} from '../../shared'
import { Mark } from '../../mark'
import { subscriptionFeed } from '../../rss/resource-feeds'
import { resourcePosts, hasPublisher } from '../../rss/resource-posts'
import { Related } from '../../related'
import { dimension } from '../../../../shared/resource-facets'
import { ResourceTools } from '../../profile/resource-tools'
import { Shell, DetailActions, PriceBadge, ResourceFeedInfo } from '../../library'
import { SiteLink } from '../../navigation'

type Props = { params: Promise<{ slug: string }> }
// The worker database is mounted at runtime, after the image is built.
export const dynamic = 'force-static'
export const revalidate = 300

async function resolve({ params }: Props) {
  const resource = resources.get((await params).slug)
  if (!resource) notFound()
  return resource
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { row, summary } = await resolve(props)
  return {
    other: {
      'csbuddy-revision': detailRevision(
        row,
        summary,
        searchTitles.get(row.url),
        detailMetadata.get(row.url)
      )
    },
    ...metadataFor({
      ...resourceCopy(row, summary),
      path: resourcePath(row),
      canonical: canonicalResourcePath(row)
    })
  }
}

function AddedBy({ credit }: { credit?: ResourceCredit }) {
  const { addedBy, addedByName, issueNumber } = credit ?? { addedBy: 'csbuddy' }
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5">
      Added by
      {issueNumber ? (
        <a
          className="inline-flex min-h-7 min-w-0 items-center gap-1.5 rounded-md text-(--accent) hover:underline underline-offset-4"
          href={repo + '/issues/' + issueNumber}
          title={addedByName}
        >
          <Image
            src={'https://avatars.githubusercontent.com/' + addedBy + '?s=40'}
            width={20}
            height={20}
            className="shrink-0 rounded-full bg-(--slate-4)"
            alt=""
            unoptimized
            referrerPolicy="no-referrer"
          />
          <span className="min-w-0 wrap-anywhere font-medium">@{addedBy}</span>
          <span className="whitespace-nowrap text-(--soft)">
            <span className="sr-only">GitHub issue </span>#{issueNumber}
          </span>
        </a>
      ) : (
        <span className="font-medium text-(--slate-12)">{addedBy}</span>
      )}
    </span>
  )
}

export default async function Detail(props: Props) {
  const resource = await resolve(props)
  const { row, topics, host, summary } = resource
  const metadata = detailMetadata.get(row.url)
  const task = row.exercise
  const steps =
    topics
      .flatMap(({ path }) => [path + '/' + row.price, path])
      .map((path) => pages.get(path)?.collection.guide?.steps)
      .find((steps) => steps?.some((item) => item.slug === row.slug)) ?? []
  const step = steps.findIndex((item) => item.slug === row.slug)
  const followUp = step === -1 ? [] : steps.slice(step + 1, step + 3)
  const matches = similarResources(resource, 7)
  const related = matches.slice(0, 6)
  const section = sections.find((s) => s.id === row.category)!
  const path = resourcePath(row)
  const child = topics.find(
    (t) => t.category === row.category && t.id.startsWith(topics[0].id + '/')
  )
  const current = child ?? topics[0]
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: section.name, path: '/resources/' + row.category },
    ...(section.topics.length > 1 ? [{ name: topics[0].name, path: topics[0].path }] : []),
    ...(child ? [{ name: child.name, path: child.path }] : []),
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
      collection={{ base: path, category: row.category, topic: current.id }}
      sections={sections}
      total={all.length}
    >
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <nav
        className="crumbs flex items-center gap-[8px] flex-wrap mb-[15px] text-(--soft) text-[13px] [&_a:hover]:text-(--accent)
          [&_svg]:size-[14px] [&_a]:gap-[8px] [&_span]:wrap-anywhere [&_span]:min-w-0"
        aria-label="Breadcrumb"
      >
        {crumbs.slice(0, -1).map((crumb) => (
          <SiteLink key={crumb.path} href={crumb.path}>
            {crumb.name}
            <ChevronRight />
          </SiteLink>
        ))}
        <span aria-current="page">{row.name}</span>
      </nav>
      <article
        className="profile [border:1px_solid_var(--line)] [background:var(--slate-2)] rounded-[15px] p-[clamp(20px,2.3vw,34px)]
          m-[22px_0_34px] [&_p]:max-w-[72ch] [&_p]:leading-[1.65] [&_p]:text-(--slate-12) [&_p]:text-[16px] [&_p]:mt-[24px]
          [&_p]:wrap-anywhere max-800:flex max-800:flex-col max-800:m-[18px_0_26px] max-800:[&_p]:text-[15px]
          max-800:[&_p]:mt-[18px]"
      >
        <div className="profile-top flex items-center justify-between gap-[20px] max-800:contents">
          <div className="identity wrap-anywhere min-w-0 flex items-center gap-[18px] max-800:gap-[12px]">
            <div
              className="mark grid place-items-center flex-none [background:var(--slate-3)] rounded-[15px] size-[68px]
                [&_:is(.brand,.initial)]:text-[28px] [&_:is(.brand,.initial)]:[background:transparent]
                [&_:is(.brand,.initial)]:size-[40px] max-800:rounded-[12px] max-800:size-[52px]
                max-800:[&_:is(.brand,.initial)]:size-[32px] [.route-skeleton_&]:block-[68px]
                max-800:[.route-skeleton_&]:block-[52px]"
            >
              <Mark row={row} />
            </div>
            <div className="min-w-0">
              <div
                className="heading flex items-center gap-[13px] [.profile_&]:wrap-anywhere [.profile_&]:min-w-0 [.identity_&]:flex-wrap
                  [.identity_&]:gap-[8px_14px] [.rss_&>svg]:text-(--accent) [.rss_&>svg]:size-[25px]
                  max-700:[.rss_&]:gap-[9px]"
              >
                <h1>{row.name}</h1>
                <PriceBadge price={row.price} raw />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-(--soft)">
                <span className="host inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
                  <Globe className="size-[15px] shrink-0" />
                  {host}
                </span>
                <AddedBy credit={metadata} />
              </div>
            </div>
          </div>
          {row.accessCheck?.status === 'unconfirmed' && (
            <p className="text-sm text-(--amber-11)">
              Access could not be confirmed on {row.accessCheck.date}. See similar resources below.
            </p>
          )}
          <DetailActions row={row} />
        </div>
        <p>{summary}</p>
        <ResourceFeedInfo url={row.url} feed={subscriptionFeed(row.url)} />
        <ResourceTools row={row} labels={resource.labels} />
        <details className="mt-3 text-[13px] text-(--soft)">
          <summary className="cursor-pointer py-2 hover:text-(--accent)">
            Learning details and access
          </summary>
          <dl className="mt-2 mb-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-4 p-4 rounded-xl border border-solid border-(--line)">
            {[
              'Level',
              'Setup',
              'Access',
              'Format',
              'Duration',
              'Language',
              'Maintenance',
              'License',
              'Technology'
            ].map((group) => (
              <div key={group}>
                <dt>{group}</dt>
                <dd className="text-(--slate-12) font-medium mt-1">
                  {dimension(resource.labels, group)}
                </dd>
              </div>
            ))}
            <div>
              <dt>Last access check</dt>
              <dd className="text-(--slate-12) font-medium mt-1">
                {row.accessCheck
                  ? row.accessCheck.date + ' · ' + row.accessCheck.status
                  : 'Unknown'}
              </dd>
            </div>
          </dl>
          Based on catalog descriptions and editorial notes. Check the provider for current terms.
        </details>
        {metadata?.productRelated && (
          <small className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-(--soft)">
            <Info aria-hidden="true" className="mt-[3px] size-[14px] shrink-0" />
            Some articles cover the publisher’s own products.
          </small>
        )}
        {startingArticles(row.url).length > 0 && (
          <section aria-label="Reading suggestions" className="mt-4">
            <h2 className="text-base font-semibold">Start with the original writing</h2>
            <ul className="mt-2 grid gap-2">
              {startingArticles(row.url).map((article) => (
                <li key={article.url}>
                  <a
                    className="text-(--accent) underline underline-offset-4"
                    data-umami-event="source_visit"
                    data-umami-event-placement="reading"
                    data-umami-event-topic={row.topic}
                    data-umami-event-price={row.price}
                    href={article.url}
                  >
                    {article.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {task && (
          <section className="my-4 rounded-xl bg-(--slate-3) p-4">
            <h2 className="text-base font-semibold">Try this exercise</h2>
            <p className="mt-2 leading-relaxed">{task}</p>
            {followUp.length > 0 && (
              <ul className="mt-3 grid gap-2">
                {followUp.map((item) => (
                  <li key={item.slug}>
                    <SiteLink
                      href={'/resource/' + item.slug}
                      className="inline-flex! font-medium text-(--accent) hover:underline"
                    >
                      {item.name}
                    </SiteLink>{' '}
                    · {item.task}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <SourcePreview row={row} />
        <nav
          className="topics flex items-center gap-[8px] flex-wrap mt-[18px] [&_a:hover]:[background:var(--slate-3)]
            [&_a:hover]:text-(--slate-12) [&_a[aria-current]]:[background:color-mix(in_srgb,var(--mint-9)_10%,transparent)]
            [&_a[aria-current]]:text-(--accent) [&_a]:h-[34px] [&_a]:p-[0_15px] [&_a]:rounded-[7px] [&_a]:text-[13px]
            [&_a]:font-[520] [&_a]:text-(--soft) [&_a]:[border:1px_solid_var(--line)] [.profile_&_svg]:size-[15px]
            [.profile_&]:mt-[22px] [.profile_&]:pt-[20px] [.profile_&]:[border-top:1px_solid_var(--line)]
            [.profile_&_a]:gap-[8px] [.profile_&_a]:p-0 [.profile_&_a]:[border:0] [.profile_&_a]:h-auto
            [.profile_&_a]:min-h-[28px] [.profile_&_a:hover]:text-(--accent) [.profile_&_a:hover]:[background:none]
            max-800:[.profile_&]:pt-[12px] max-800:[.profile_&]:mt-[15px]"
          aria-label="Topics"
        >
          {topics.map((t) => (
            <SiteLink href={t.path} key={t.path}>
              {t.name}
              <ChevronRight />
            </SiteLink>
          ))}
        </nav>
      </article>
      <Related
        key={row.slug}
        name={row.name}
        topic={row.topic}
        category={row.category}
        slug={row.slug}
        initial={related}
        productRelatedFeed={metadata?.productRelatedFeed}
        publisher={row.topic === 'Personal Blogs' || hasPublisher(row.url) ? row.url : undefined}
        articles={resourcePosts(row.url, related)}
        sections={sections}
        hasMore={matches.length > 6}
      >
        <div
          className="similar-heading flex items-center justify-between gap-[20px] mb-[17px] [&_svg]:size-[15px] [&_h2]:text-[21px]
              [&_h2]:tracking-[-0.5px] [&_h2]:font-[620] [&_a]:text-[13px] [&_a]:text-(--soft) [&_a]:gap-[7px] [&_a]:min-h-[30px]
              [&_a:hover]:text-(--accent) max-800:[&_h2]:text-[18px] max-800:gap-[8px] max-800:flex-wrap"
        >
          <h2 id="similar">Similar resources</h2>
          <SiteLink href={current.path}>
            View topic <ArrowRight />
          </SiteLink>
        </div>
      </Related>
    </Shell>
  )
}
