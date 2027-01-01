import type { ReactNode } from 'react'
import { Mail, ArrowUpRight } from 'lucide-react'
import { EditorialPage, overline } from './frame'
import { policies, policyNames, type PolicyName } from './policies'
import { metadataFor } from '../seo'
import { contactEmail } from '../shared'

export function policyMetadata(name: PolicyName) {
  const { title, description } = policies[name]
  return metadataFor({
    title: title + ' | CSBuddy',
    description,
    path: '/' + name,
    canonical: '/' + name
  })
}
const mailbox = contactEmail.replace('@', '+csbuddy-copyright@')
export function Contact({ privacy = false }: { privacy?: boolean }) {
  const address = privacy ? contactEmail : mailbox
  const subject = privacy ? 'CSBuddy privacy request' : 'CSBuddy publisher or copyright request'
  const body = privacy
    ? 'I would like help with…'
    : 'Request type: \nOriginal URL: \nCSBuddy URL: \nMy relationship to the work: \nRequested change: \n'
  return (
    <a
      className="inline-flex max-w-full items-center gap-2 rounded-xl bg-(--mint-3) px-4 py-3 text-(--mint-11)! font-semibold hover:bg-(--mint-4)"
      href={
        'mailto:' +
        address +
        '?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body)
      }
    >
      <Mail aria-hidden="true" className="size-4! shrink-0" />
      <span className="wrap-anywhere">{address}</span>
    </a>
  )
}
export function PolicyPage({
  name,
  sections
}: {
  name: PolicyName
  sections: [string, string, ReactNode][]
}) {
  const meta = policies[name]
  return (
    <EditorialPage path={'/' + name} {...meta}>
      <div className="mx-auto max-w-[1080px]">
        <header className="border-b border-(--line) pt-7 pb-9 md:pt-12">
          <p className={overline + ' text-(--mint-11)'}>CSBuddy / Site policies</p>
          <h1 className="mt-4! text-[clamp(38px,6vw,74px)]! leading-[1.04]! tracking-[-.055em]!">
            {meta.title}
          </h1>
          <p className="mt-5! max-w-[58ch] text-lg leading-relaxed text-(--soft)">
            {meta.description}
          </p>
          <p className="mt-4! text-sm text-(--soft)">
            Updated{' '}
            {name === 'terms' ? (
              <time dateTime="2027-01-01">1 January 2027</time>
            ) : name === 'bot' || name === 'publishers' || name === 'privacy' ? (
              <time dateTime="2026-12-17">17 December 2026</time>
            ) : (
              <time dateTime="2026-12-13">13 December 2026</time>
            )}
          </p>
        </header>
        <div className="grid gap-8 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-14">
          <nav
            aria-label="Site policies"
            className="flex flex-wrap content-start gap-2 md:sticky md:top-32 md:flex-col md:self-start"
          >
            {policyNames.map((key) => (
              <a
                key={key}
                href={'/' + key}
                aria-current={name === key ? 'page' : undefined}
                className="flex justify-between gap-2 rounded-lg px-3 py-2 text-sm text-(--soft) hover:bg-(--slate-3) aria-[current=page]:bg-(--mint-3) aria-[current=page]:text-(--mint-11)!"
              >
                {policies[key].title}
                {key !== name && <ArrowUpRight aria-hidden="true" className="size-4!" />}
              </a>
            ))}
          </nav>
          <article className="min-w-0 max-w-[72ch] divide-y divide-(--line) [&_p+p]:mt-4 [&_a:not([href^=mailto])]:inline [&_a]:text-(--mint-11) [&_a:hover]:underline [&_code]:wrap-anywhere [&_code]:text-[.92em] [&_li]:mb-2 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5">
            {sections.map(([id, heading, content]) => (
              <section key={id} id={id} className="py-7 first:pt-1">
                <h2 className="mb-3! text-[clamp(22px,2.5vw,30px)]! font-semibold leading-tight tracking-tight">
                  {heading}
                </h2>
                <div className="text-[16px] leading-[1.75] text-(--soft) wrap-anywhere">
                  {content}
                </div>
              </section>
            ))}
          </article>
        </div>
      </div>
    </EditorialPage>
  )
}
