import { Wordmark, brandText } from '../wordmark'
import { counts } from './counts'
import { Coverage } from './coverage'
import Image from 'next/image'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { all, sections } from '../catalog'
import { EditorialPage, action, heading, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { repo } from '../shared'

const title = 'About CSBuddy'
const description =
  'Inside the open-source CSBuddy archive. Explore the computer science catalog by subject, see how entries are maintained and contribute a resource of your own.'
export const metadata = metadataFor({ title, description, path: '/about', canonical: '/about' })

export default function About() {
  const largest = Math.max(...sections.map((section) => section.count))
  const totals = [
    [all.length, 'Resources'],
    [sections.reduce((sum, section) => sum + section.topics.length, 0), 'Topics'],
    [sections.length, 'Categories']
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
              A living
              <br />
              <em className="text-[#dfb477]">index.</em>
            </h1>
            <p className="mt-6! max-w-[42ch] text-[clamp(16px,1.55vw,21px)] leading-relaxed text-[#e0d0b6]">
              <Wordmark /> is an open-source collection for people learning computer science. Follow
              a question from its first explanation to an exercise you can try yourself.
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
          <h2 className={heading}>Inside the archive</h2>
          <p className="mt-5! max-w-[52ch] text-lg leading-relaxed text-[#e2ded6]">
            A good link often raises another question. Can I practise this? What does it cost? Who
            wrote it? Each catalog entry pairs its original source with a summary, topic and price
            label to help you decide where to spend your time.
          </p>
          <p className="mt-4! max-w-[57ch] leading-relaxed text-(--soft)">
            The catalog lives in public topic files on GitHub. Readers can suggest a missing course,
            correct a description or send a change directly. Bookmarks stay in the browser where you
            save them. Contributors propose listings and maintainers review changes on GitHub.
            Popular picks combine domain popularity and editorial order. Check the course
            requirements before choosing a lesson.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <a href="/resources" className={action + ' bg-[#ecdfc9] text-[#32291c]!'}>
              Browse resources <ArrowUpRight />
            </a>
            <a href={repo + '/tree/main/data/resources'} className="gap-2 hover:underline">
              Read the catalog source <ArrowUpRight />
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
            {sections.map((s) => (
              <li key={s.id} className="border-0 border-t border-solid border-[#b5a891]">
                <a
                  href={'/resources/' + s.id}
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
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="border-0 border-t border-solid border-(--line) pt-8">
        <h2 className={heading}>Take part</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {[
            [
              'Suggest a resource',
              'Share an English course, educational playlist or exercise and tell us who it helped.',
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
      <Coverage rows={counts} />
    </EditorialPage>
  )
}
