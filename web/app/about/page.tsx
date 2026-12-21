import { Wordmark, brandText } from '../wordmark'
import { counts, groups } from './counts'
import { Coverage } from './coverage'
import Image from 'next/image'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { all } from '../catalog'
import { EditorialPage, action, heading, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { repo } from '../shared'

const title = 'About CSBuddy'
const description =
  'How a personal search for technical blogs grew into CSBuddy, an open-source archive and RSS & Atom reader for people learning computer science.'
export const metadata = metadataFor({ title, description, path: '/about', canonical: '/about' })

export default function About() {
  const largest = Math.max(...groups.map((section) => section.count))
  const totals = [
    [all.length, 'Resources'],
    [counts.length, 'Topics'],
    [groups.length, 'Categories']
  ] as const
  return (
    <EditorialPage path="/about" title={title} description={description}>
      <header className="overflow-hidden rounded-[22px] border border-solid border-[#534531] bg-[#1a1714] text-[#f2e3c7]">
        <div className="mx-[clamp(22px,4vw,64px)] flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-[#574838] py-4">
          <p className={overline}>
            About <Wordmark />
          </p>
          <a href="#catalog" className="gap-2 font-mono text-xs hover:underline">
            Subject index <ArrowDown />
          </a>
        </div>
        <div className="grid items-center gap-2 px-[clamp(22px,4vw,64px)] py-[clamp(24px,3vw,50px)] md:grid-cols-[1fr_.95fr]">
          <div>
            <h1 className="font-serif! text-[clamp(64px,8.6vw,136px)]! font-normal! leading-[.89]! tracking-[-.073em]!">
              For
              <br />
              <em className="text-[#dfb477]">readers.</em>
            </h1>
            <p className="mt-6! max-w-[42ch] text-[clamp(16px,1.55vw,21px)] leading-relaxed text-[#e0d0b6]">
              I started <Wordmark /> because I wanted an easier way to find the people writing about
              the things I was trying to learn.
            </p>
          </div>
          <Image
            src="/editorial/archive-drawer.webp"
            alt="An open library drawer filled with worn subject cards and brass hardware."
            width="1024"
            height="1024"
            loading="eager"
            fetchPriority="high"
            className="mx-auto block h-auto aspect-square w-[88%] max-w-[440px] object-contain mix-blend-lighten motion-safe:animate-art-arrive"
          />
        </div>
        <dl className="m-0 grid grid-cols-3 divide-x divide-solid divide-[#bdab8c] bg-[#eee1c8] px-[clamp(8px,3vw,52px)] py-5 text-[#30271d]">
          {totals.map(([count, name]) => (
            <div key={name} className="flex flex-col-reverse px-[clamp(9px,2vw,32px)]">
              <dt className={overline + ' mt-1 tracking-[.08em]'}>{name}</dt>
              <dd className="m-0 font-serif text-[clamp(30px,4.2vw,65px)] leading-none tracking-[-.06em]">
                {count.toLocaleString('en-US')}
              </dd>
            </div>
          ))}
        </dl>
      </header>
      <div className="my-[clamp(40px,6vw,90px)] grid items-start gap-[clamp(30px,5vw,86px)] lg:grid-cols-[.94fr_1fr]">
        <section>
          <h2 className={heading}>
            Why I built <Wordmark />
          </h2>
          <p className="mt-5! max-w-[52ch] text-lg leading-relaxed text-[#e2ded6]">
            When I’m learning something technical, I’d rather read an article than watch a video. I
            like being able to pause over a piece of code, jump back to a paragraph and follow a
            link when a new question comes up.
          </p>
          <p className="mt-4! max-w-[57ch] leading-relaxed text-(--soft)">
            Some of my favorite writing lives on personal blogs. I love reading how someone tracked
            down a bug, what they tried first and why it didn’t work. But how do you find that
            person’s blog if you’ve never heard of them?
          </p>
          <p className="mt-4! max-w-[57ch] leading-relaxed text-(--soft)">
            I started collecting those sites for myself. I opened the collection to everyone because
            I wanted you to be able to start with a subject you’re curious about and leave with a
            new writer to follow.
          </p>
          <p className="mt-4! max-w-[57ch] leading-relaxed text-(--soft)">
            That’s why reading has become such a big part of <Wordmark />. You can browse personal
            blogs by subject, catch up on new posts in the RSS &amp; Atom reader and share a writer
            you think more people should know about.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <a
              href="/resources/articles-research/personal-blogs"
              className={action + ' bg-[#ecdfc9] text-[#32291c]!'}
            >
              Browse personal blogs <ArrowUpRight />
            </a>
            <a href="/rss" className="gap-2 hover:underline">
              Read recent posts <ArrowUpRight />
            </a>
          </div>
        </section>
        <section
          id="catalog"
          className="rounded-2xl bg-[#e9dec9] p-[clamp(20px,3vw,40px)] text-[#30281f]"
        >
          <h2 className="mb-5! font-serif text-[clamp(32px,3.5vw,52px)] font-normal leading-none tracking-[-.05em]">
            Subject index
          </h2>
          <ul className="list-none">
            {groups.map((s) => (
              <li key={s.path} className="border-0 border-t border-solid border-[#b5a891]">
                <a
                  href={s.path}
                  className="group grid! grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1.5 py-3 hover:text-[#704315]!"
                >
                  <span className="font-semibold">{s.name}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {s.count}
                    <span className="sr-only"> resources</span>
                  </span>
                  <ArrowUpRight className="size-4! motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                  <span
                    aria-hidden="true"
                    className="col-span-3 block h-0.5 max-w-[65%] bg-[#cabea9]"
                  >
                    <span
                      className="block h-full bg-[#746247]"
                      style={{ width: (s.count / largest) * 100 + '%' }}
                    />
                  </span>
                </a>
                <details className="pb-3 text-sm">
                  <summary className="cursor-pointer hover:underline">
                    {s.rows.length} {s.rows.length === 1 ? 'topic' : 'topics'}
                  </summary>
                  <ul className="mt-2 list-none">
                    {s.rows.map((row) => (
                      <li key={row.path}>
                        <a
                          href={row.path}
                          className="flex! justify-between gap-2 py-1 hover:underline"
                        >
                          {row.name}
                          <span className="font-mono tabular-nums">
                            {row.free + row.freemium + row.paid}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="border-0 border-t border-solid border-(--line) pt-8">
        <h2 className={heading}>How we select resources</h2>
        <p className="my-4 max-w-[72ch] leading-relaxed text-(--soft)">
          For new suggestions, we look for English collections and structured courses that teach
          multiple computing skills. We check the publisher, topic and access terms, and flag
          entries when we can’t confirm access. Automated checks catch duplicates and feed errors.
          Editors review corrections and decide which resources to include. Sponsors have separate,
          labelled placements and cannot buy an editorial recommendation.{' '}
          <a
            className="text-(--accent) hover:underline"
            href={repo + '/blob/main/docs/editorial-workflow.md'}
          >
            Read the editorial workflow
          </a>
          .
        </p>
        <h2 className={heading}>Take part</h2>
        <p className="mt-4! max-w-[68ch] leading-relaxed text-(--soft)">
          The{' '}
          <a href="/resources" className="inline! underline underline-offset-4">
            archive
          </a>{' '}
          also includes courses, exercises and projects. Each listing links to the original source
          and includes a summary, topic and price. You can suggest a change or edit the{' '}
          <a
            href={repo + '/tree/main/data/resources'}
            className="inline! underline underline-offset-4"
          >
            catalog files on GitHub
          </a>
          . Maintainers review each contribution.
        </p>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {[
            [
              'Suggest a collection',
              'Share an English collection or course. Include two independent lessons, labs or articles with different learning goals. A single activity does not qualify.',
              repo + '/issues/new?template=resource.yml'
            ],
            [
              'Correct a listing',
              'Send an updated link, price or description for an existing entry.',
              repo + '/issues/new?template=correction.yml'
            ],
            [
              'Support CSBuddy',
              'Help maintain the archive or share a learning opportunity with readers.',
              '/sponsor'
            ]
          ].map(([label, body, href]) => (
            <a
              key={href}
              href={href}
              className="group grid! items-start! gap-3 border-0 border-t-2 border-solid border-[#806d50] pt-4"
            >
              <strong className="flex items-center justify-between gap-3 text-xl">
                <span>{brandText(label)}</span>
                <ArrowUpRight className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-1" />
              </strong>
              <span className="max-w-[40ch] text-(--soft)">{body}</span>
            </a>
          ))}
        </div>
      </section>
      <Coverage groups={groups} />
    </EditorialPage>
  )
}
