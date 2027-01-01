import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { catalog, originals } from '../catalog'
import { identifiers, licensePath, type Document } from '../model'
import { EditorialPage, overline } from '../../editorial/frame'
import { metadataFor } from '../../seo'
type Props = { params: Promise<{ id: string }> }
export const dynamicParams = false
export async function generateStaticParams() {
  const { rows, licenses } = await catalog()
  return [
    ...rows.map(({ id }) => ({ id })),
    ...licenses.map((l) => ({ id: licensePath(l.id).slice('/notices/'.length) }))
  ]
}
async function resolve({ params }: Props) {
  const path = '/notices/' + (await params).id
  const { rows, licenses } = await catalog()
  const row = rows.find((r) => '/notices/' + r.id === path)
  const license = licenses.find((l) => licensePath(l.id) === path)
  if (!row && !license) notFound()
  const title = row ? row.name + (row.version ? ' ' + row.version : '') : license!.id
  const description =
    row?.note ?? (row ? 'License and attribution for ' + row.name + ' in CSBuddy.' : license!.name)
  return { path, description, title, licenses, row, license }
}
export async function generateMetadata(props: Props) {
  const { path, description, title } = await resolve(props)
  return metadataFor({
    title: title + ' | CSBuddy notices',
    path,
    canonical: path,
    description,
    noindex: true
  })
}
const prose =
  'whitespace-pre-wrap wrap-anywhere rounded-xl bg-(--slate-2) p-4 sm:p-6 font-mono text-[13px] leading-[1.8] text-(--slate-12) overflow-x-auto'
export default async function ReadNotice(props: Props) {
  const { path, description, title, licenses, row, license } = await resolve(props)
  const texts: Document[] = row?.files ? await originals(row.id) : []
  const refs = row ? identifiers(row.license).map((id) => licenses.find((l) => l.id === id)!) : []
  return (
    <EditorialPage path={path} title={title} description={description}>
      <article className="mx-auto max-w-[910px] pt-3 md:pt-8">
        <a href="/notices" className="text-sm text-(--mint-11) gap-2 min-h-11">
          <ArrowLeft aria-hidden="true" />
          All licenses and notices
        </a>
        <header className="mt-6 pb-6 mb-6 border-0 border-b border-solid border-(--line)">
          <p className={overline + ' text-(--soft)'}>{row?.group ?? 'License text'}</p>
          <h1 className="my-4! text-[clamp(30px,5vw,54px)]! leading-tight! tracking-[-.045em]! wrap-anywhere">
            {title}
          </h1>
          <p className="text-base leading-relaxed max-w-[70ch] text-(--soft)">{description}</p>
          {row && (
            <div className="flex flex-wrap gap-x-6 gap-y-3 items-center mt-5">
              <code className="text-sm bg-(--mint-3) text-(--mint-11) py-2 px-3 rounded-lg wrap-anywhere">
                {row.license}
              </code>
              <a href={row.url} className="min-h-10 gap-1 text-sm hover:underline text-(--mint-11)">
                Upstream source
                <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
          )}
        </header>
        {license && <pre className={prose}>{license.text}</pre>}
        {row && (
          <>
            {refs.length > 0 && row.id !== 'csbuddy' && (
              <section className="mb-8 space-y-3">
                <h2 className="text-xl! font-semibold tracking-tight">
                  License {refs.length > 1 ? 'texts' : 'text'}
                </h2>
                {refs.map((l) => (
                  <a
                    key={l.id}
                    href={licensePath(l.id)}
                    className="flex! w-fit text-(--mint-11) text-[15px] leading-relaxed gap-2 hover:underline"
                  >
                    {l.name}
                    <ArrowUpRight aria-hidden="true" className="shrink-0" />
                  </a>
                ))}
              </section>
            )}
            {!!texts.length && (
              <section>
                <h2 className="text-xl! font-semibold tracking-tight mb-4!">
                  {row.id === 'csbuddy'
                    ? 'GNU Affero General Public License v3.0'
                    : 'Original files · ' + texts.length}
                </h2>
                {texts.map(({ name, text }, index) => (
                  <details
                    key={name}
                    open={index === 0 || texts.length <= 3}
                    className="mb-2 rounded-xl border border-solid border-(--line)"
                  >
                    <summary className="p-4 cursor-pointer font-mono text-sm wrap-anywhere text-(--mint-11)">
                      {name}
                    </summary>
                    <pre className={prose}>{text}</pre>
                  </details>
                ))}
              </section>
            )}
            {!texts.length && (
              <p className="text-sm text-(--soft)">
                This entry has no separate notice file in this build. Use the license text above and
                the upstream source for attribution details.
              </p>
            )}
          </>
        )}
      </article>
    </EditorialPage>
  )
}
