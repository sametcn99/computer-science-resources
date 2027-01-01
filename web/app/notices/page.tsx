import { ArrowUpRight, BookOpenText, ChevronDown, Scale } from 'lucide-react'
import { EditorialPage, overline } from '../editorial/frame'
import { policies } from '../editorial/policies'
import { policyMetadata } from '../editorial/policy'
import { catalog } from './catalog'
import { identifiers, licensePath } from './model'
import { Directory } from './directory'
export const metadata = policyMetadata('notices')

export default async function Notices() {
  const { rows, locked, installed, licenses } = await catalog()
  const project = rows.find((r) => r.id === 'csbuddy')!
  return (
    <EditorialPage path="/notices" {...policies.notices}>
      <div className="mx-auto max-w-[1150px]">
        <header className="grid gap-7 items-end md:grid-cols-[minmax(0,1.65fr)_minmax(250px,1fr)] pt-6 md:pt-10 pb-8">
          <div>
            <p className={overline + ' text-(--mint-11)'}>CSBuddy / Open source</p>
            <h1 className="mt-3! text-[clamp(36px,4.45vw,64px)]! leading-[1.06]! tracking-[-.055em]!">
              Licenses and notices
            </h1>
            <p className="mt-4! text-base md:text-lg leading-relaxed text-(--soft) max-w-[54ch]">
              Find a component, read its license and see the original copyright notices included
              with this version of CSBuddy.
            </p>
          </div>
          <a
            href="/notices/csbuddy"
            className="group flex flex-col items-start! gap-3 p-5 rounded-2xl bg-(--mint-2) border border-solid border-(--mint-6) hover:border-(--mint-9)"
          >
            <span className="flex items-center gap-2 w-full font-medium text-sm text-(--mint-11)">
              <Scale aria-hidden="true" /> Project license{' '}
              <ArrowUpRight className="ml-auto" aria-hidden="true" />
            </span>
            <strong className="text-2xl tracking-tight">{project.license}</strong>
            <span className="text-sm leading-relaxed text-(--soft)">
              CSBuddy code and original catalog
            </span>
          </a>
        </header>
        <details className="group rounded-2xl bg-(--slate-2) border border-solid border-(--line)">
          <summary className="flex cursor-pointer items-center gap-3 px-5 py-4 text-base font-semibold hover:text-(--mint-11) [&::-webkit-details-marker]:hidden">
            <BookOpenText aria-hidden="true" className="text-(--mint-11)" /> License texts
            <span className="text-sm font-normal text-(--soft)">{licenses.length}</span>
            <ChevronDown aria-hidden="true" className="ml-auto group-open:rotate-180" />
          </summary>
          <div className="px-5 pb-5">
            <p className="text-sm text-(--soft) leading-relaxed">
              Standard texts come from the{' '}
              <a href="https://spdx.org/licenses/" className="text-(--mint-11) underline">
                SPDX License List
              </a>
              . Font entries include additional upstream terms. Open a component below for its own
              files and attributions.
            </p>
            <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-2">
              {licenses.map((l) => (
                <a
                  key={l.id}
                  href={licensePath(l.id)}
                  className="flex items-center gap-2 rounded-lg px-3 py-3 text-sm bg-(--slate-3) hover:bg-(--slate-4)"
                >
                  <span>{l.id}</span>
                  <span className="ml-auto text-xs tabular-nums text-(--soft)">
                    {rows.filter((r) => identifiers(r.license).includes(l.id)).length}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </details>
        <Directory
          rows={rows.map(({ id, name, version, group, license }) => ({
            id,
            name,
            version,
            group,
            license
          }))}
          licenses={licenses.map(({ id, name }) => ({ id, name }))}
        />
        <section className="border-t border-(--line) py-7 space-y-3 text-(--soft) leading-relaxed text-sm">
          <h2 className="text-xl! font-semibold text-(--slate-12)">What’s included</h2>
          <p>
            This build lists {locked} distinct package versions from the Bun lockfile. {installed}{' '}
            were available locally. For other platform variants the registry declaration is matched
            to the locked release. Bundled versions that differ from the lockfile appear separately.
          </p>
          <p>
            The index includes project and runtime notices, artwork, fonts and development tools. A
            dependency can appear in several versions. Each row preserves the declared license
            expression, including AND and OR. Read the original files for additional terms that
            apply to bundled work.
          </p>
          <p>
            Linked resources, article excerpts, publisher logos and trademarks have their own terms.
            See{' '}
            <a className="text-(--mint-11) underline" href="/terms">
              Terms of use
            </a>{' '}
            and{' '}
            <a className="text-(--mint-11) underline" href="/copyright">
              Copyright and removal
            </a>
            .
          </p>
        </section>
      </div>
    </EditorialPage>
  )
}
