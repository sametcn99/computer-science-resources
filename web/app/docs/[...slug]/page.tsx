import { brandText } from '../../wordmark'
import { Diagram } from '../diagram'
import { ArrowLeft, ArrowRight, FileCode, Rss } from 'lucide-react'
import { notFound } from 'next/navigation'
import { EditorialPage, overline } from '../../editorial/frame'
import { metadataFor } from '../../seo'
import { repo } from '../../shared'
import { documents } from '../catalog'
import { renderGuide } from '../render'

export const dynamicParams = false
export function generateStaticParams() {
  return documents().map((doc) => ({ slug: doc.slug.split('/') }))
}
type Props = { params: Promise<{ slug: string[] }> }
async function guide({ params }: Props) {
  const slug = (await params).slug.join('/')
  const guides = documents()
  const doc = guides.find((item) => item.slug === slug)
  if (!doc) notFound()
  return { doc, guides }
}
export async function generateMetadata(props: Props) {
  const {
    doc: { path, title, description }
  } = await guide(props)
  return metadataFor({ path, canonical: path, title: title + ' | CSBuddy', description })
}
export default async function Guide(props: Props) {
  const { doc, guides } = await guide(props)
  const { path, title, description } = doc
  const { blocks, sections } = renderGuide(doc, guides)
  const index = guides.indexOf(doc)
  const links = (
    <nav aria-label="On this page" className="grid gap-3 text-sm leading-snug text-(--slate-11)">
      {sections.map(({ id, label }) => (
        <a key={id} className="hover:text-(--mint-11)" href={'#' + id}>
          <span>{brandText(label)}</span>
        </a>
      ))}
    </nav>
  )
  return (
    <EditorialPage path={path} title={title} description={description}>
      <div className="mx-auto max-w-[1140px] pt-4">
        <div className="flex flex-wrap gap-5 text-sm text-(--mint-11) [&_a]:gap-2 [&_a:hover]:underline">
          <a href="/docs">
            <ArrowLeft size={16} /> Documentation
          </a>
          {doc.slug === 'rss-connections' && (
            <a href="/rss">
              <Rss size={16} /> RSS Feed
            </a>
          )}
          <a href={repo + '/blob/main' + path + '.md'} className="ml-auto">
            <FileCode size={16} /> Source
          </a>
        </div>
        <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-14">
          {sections.length > 0 && (
            <>
              <details className="mt-5 lg:hidden rounded-xl bg-(--slate-3) p-4">
                <summary className="cursor-pointer text-sm open:mb-4">On this page</summary>
                <div className="pt-4">{links}</div>
              </details>
              <aside className="hidden lg:block col-start-2 row-start-1 sticky top-[140px] max-h-[calc(100vh-170px)] overflow-y-auto mt-8 border-0 border-l border-solid border-(--slate-6) pl-5">
                <div className={overline + ' mb-4'}>On this page</div>
                {links}
              </aside>
            </>
          )}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <article
              className="mt-5 [&_.table-scroll]:overflow-auto [&_table]:min-w-[520px] text-[15px] leading-7 wrap-anywhere text-(--slate-11)
          [&_:is(h1,h2,h3,strong)]:text-(--slate-12) [&_:is(h1,h2,h3)]:leading-tight [&_:is(h1,h2,h3)]:tracking-tight
          [&_h1]:text-4xl [&_h2]:mt-12 [&_h2]:text-2xl [&_h3]:mt-8 [&_h3]:text-lg
          [&_a]:inline! [&_a]:p-0! [&_p]:my-4 [&_a]:text-(--mint-11) [&_a:hover]:underline [&_li]:my-2 [&_:is(ol,ul)]:pl-6
          [&_code]:text-[.9em] [&_code]:text-(--slate-12) [&_pre]:whitespace-pre-wrap [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:bg-(--slate-3) [&_pre]:p-4
          [&_table]:w-full [&_table]:border-collapse [&_table]:text-left [&_table]:text-sm [&_th]:bg-(--slate-3)
          [&_:is(th,td)]:p-3 [&_:is(th,td)]:align-top [&_:is(th,td)]:[border:1px_solid_var(--slate-6)] [&_td:first-child]:w-1/3"
            >
              {blocks.map((block) =>
                !block.image ? (
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: Repository documentation with raw HTML disabled.
                  <div key={block.id} dangerouslySetInnerHTML={{ __html: block.html }} />
                ) : (
                  <Diagram key={block.id} label={block.label} {...block.image} />
                )
              )}
            </article>
            <nav
              aria-label="More guides"
              className="mt-14 grid gap-4 border-0 border-t border-solid border-(--slate-6) pt-6 sm:grid-cols-2 text-sm text-(--mint-11) [&_a]:gap-3 [&_a:hover]:underline [&_svg]:shrink-0"
            >
              {index > 0 && (
                <a href={guides[index - 1].path}>
                  <ArrowLeft size={16} />
                  <span>{brandText(guides[index - 1].title)}</span>
                </a>
              )}
              {index < guides.length - 1 && (
                <a className="sm:col-start-2 justify-end text-right" href={guides[index + 1].path}>
                  <span>{brandText(guides[index + 1].title)}</span>
                  <ArrowRight size={16} />
                </a>
              )}
            </nav>
          </div>
        </div>
      </div>
    </EditorialPage>
  )
}
