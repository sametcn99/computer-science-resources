import { Wordmark } from '../wordmark'
import { ArrowDown, ArrowUpRight, Database, Heart, Mail, Rss } from 'lucide-react'
import Image from 'next/image'
import { EditorialPage, action, heading, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { contactEmail, githubSponsorsUrl, sponsorPath, sponsorshipUrl } from '../shared'

const title = 'Sponsor CSBuddy'
const description =
  'Support CSBuddy through GitHub Sponsors or feature your project in the Resources archive and RSS Feed. See where each sponsorship appears and how to get in touch.'
export const metadata = metadataFor({
  title: title + ' | CSBuddy',
  description,
  path: sponsorPath,
  canonical: sponsorPath
})

export default function Sponsor() {
  return (
    <EditorialPage path={sponsorPath} title={title} description={description}>
      <header className="grid overflow-hidden rounded-[24px] bg-[#c8f0cf] text-[#102b22] md:grid-cols-[1.08fr_1fr]">
        <div className="flex flex-col items-start justify-between gap-8 p-[clamp(24px,4.5vw,72px)]">
          <p className={overline + ' flex items-center gap-2'}>
            <span aria-hidden="true" className="size-2 rounded-full bg-current" />
            <Wordmark /> sponsorship
          </p>
          <div>
            <h1 className="text-[clamp(56px,7.3vw,110px)]! leading-[.9]! tracking-[-.082em]!">
              Share the
              <br />
              <em className="font-serif font-normal tracking-[-.065em]">spotlight.</em>
            </h1>
            <p className="mt-6! max-w-[41ch] text-[clamp(16px,1.5vw,20px)] leading-relaxed">
              Introduce your course, tool or next release to people looking for something to learn
              or build.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="#placements" className={action + ' bg-[#103b2c] text-[#e3f9e9]!'}>
              Compare placements <ArrowDown />
            </a>
            <a href={githubSponsorsUrl} className="gap-2 hover:underline">
              GitHub Sponsors <ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="grid place-items-center bg-[radial-gradient(ellipse_at_center,#23392e,#101b16_70%)] p-[clamp(12px,2vw,32px)]">
          <Image
            src="/editorial/sponsor-edition.webp"
            width={1024}
            height={1024}
            loading="eager"
            fetchPriority="high"
            className="mx-auto block h-auto w-[88%] max-w-[440px] object-contain mix-blend-screen motion-safe:animate-art-arrive"
            alt="Mint metal printing plates twist into a tall helical stack."
          />
        </div>
      </header>

      <section id="placements" className="mt-[clamp(44px,6vw,88px)]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 className={heading}>Sponsored placements</h2>
          <p className="max-w-[38ch] text-(--soft)">
            Choose where readers discover your project. Both placements carry a sponsorship label.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <article
            id="resources-spot"
            className="group overflow-hidden rounded-2xl border border-solid border-(--line) bg-(--slate-2)"
          >
            <div className="grid min-h-[212px] place-items-center bg-[repeating-linear-gradient(135deg,#1b362e_0_1px,#172b25_1px_14px)] p-6">
              <div className="flex w-full max-w-[350px] items-center gap-4 rounded-lg border border-solid border-[#548572] bg-[#173229] p-4 shadow-2xl motion-safe:transition-transform motion-safe:group-hover:-translate-y-1">
                <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-[#ace6bb] text-[#113927]">
                  <Database className="size-7!" />
                </div>
                <div>
                  <span className={overline + ' text-[#a6d6b5]'}>Example · Sponsored</span>
                  <strong className="mt-1 block text-base leading-snug text-[#f3faf5]">
                    Practice SQL with production-style datasets
                  </strong>
                </div>
              </div>
            </div>
            <div className="p-[clamp(20px,3vw,38px)]">
              <h3 className="text-[clamp(24px,3vw,36px)] tracking-[-.04em]">Resources spotlight</h3>
              <p className="my-3! text-base leading-relaxed text-(--soft)">
                A wide card above Popular Picks on the first page of eligible resource collections.
                Include your name, logo, headline, description and project link.
              </p>
              <p className="leading-relaxed">
                A database course could send readers straight to its first free practice lab.
              </p>
              <a href="/resources" className="mt-5 w-fit gap-2 text-(--mint-11)! hover:underline">
                View the resource archive <ArrowUpRight />
              </a>
            </div>
          </article>
          <article
            id="rss-spot"
            className="group overflow-hidden rounded-2xl border border-solid border-(--line) bg-(--slate-2)"
          >
            <div className="grid min-h-[212px] place-items-center bg-[radial-gradient(#514761_1px,transparent_1px)] bg-[#272233] bg-size-[11px_11px] p-6">
              <div className="w-full max-w-[350px] rounded-xl border border-solid border-[#61526f] bg-[#25212c] p-4 shadow-2xl motion-safe:transition-transform motion-safe:group-hover:-translate-y-1">
                <div className="mb-3 flex items-center gap-2 border-0 border-b border-solid border-[#4a4057] pb-2 font-mono text-xs text-[#ceb6ea]">
                  <Rss /> RSS Feed
                </div>
                <span className={overline + ' text-[#d5b8ed]'}>Example · Sponsored</span>
                <strong className="mt-1 block text-base text-[#f4edf9]">
                  Try the new trace debugger
                </strong>
              </div>
            </div>
            <div className="p-[clamp(20px,3vw,38px)]">
              <h3 className="text-[clamp(24px,3vw,36px)] tracking-[-.04em]">RSS Feed card</h3>
              <p className="my-3! text-base leading-relaxed text-(--soft)">
                A sponsored card near the top of the reader’s All tab. It spans a full row in grid,
                list and compact views and opens your announcement.
              </p>
              <p className="leading-relaxed">
                A tool team could link to release notes and a getting-started example for its new
                debugger.
              </p>
              <a href="/rss" className="mt-5 w-fit gap-2 text-(--violet-11)! hover:underline">
                View the RSS Feed <ArrowUpRight />
              </a>
            </div>
          </article>
        </div>
      </section>
      <section className="mt-[clamp(40px,5vw,72px)] grid gap-7 border-0 border-y border-solid border-(--line) py-[clamp(32px,5vw,64px)] md:grid-cols-2">
        <div>
          <h2 className={heading}>Request a placement</h2>
          <p className="mt-4! max-w-[50ch] text-base leading-relaxed text-(--soft)">
            Send your project name and URL, preferred spot and dates, a short description and a logo
            if you have one. We’ll confirm availability, pricing and final copy by email.
          </p>
          <a className={action + ' mt-6 bg-[#c8f0cf] text-[#102b22]!'} href={sponsorshipUrl}>
            <Mail /> {contactEmail}
          </a>
        </div>
        <blockquote className="m-0 self-center border-0 border-l-2 border-solid border-[#89b69a] pl-6 font-serif text-[clamp(22px,2.4vw,34px)] leading-snug text-[#c8dccd]">
          “Hi Samet, we’re launching a Git course and would like the Resources spotlight for one
          week in February. Here’s the course link, square logo and description.”
        </blockquote>
      </section>
      <section className="mt-9 flex flex-wrap items-center gap-5">
        <Heart aria-hidden="true" className="size-8! text-[#b8e3c1]" />
        <div className="max-w-[64ch]">
          <h2 className="text-2xl tracking-tight">Support the project on GitHub</h2>
          <p className="mt-2! text-(--soft)">
            Help @sametcn99 maintain the archive. The footer credits public sponsors, with groups
            for individuals and organizations.
          </p>
        </div>
        <a
          href={githubSponsorsUrl}
          className={action + ' border border-solid border-(--line) md:ml-auto'}
        >
          Go to GitHub Sponsors <ArrowUpRight />
        </a>
      </section>
    </EditorialPage>
  )
}
