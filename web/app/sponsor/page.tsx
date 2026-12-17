import { Wordmark } from '../wordmark'
import { ArrowDown, ArrowUpRight, Heart, Mail, LayoutGrid, List, AlignJustify } from 'lucide-react'
import Image from 'next/image'
import { ResourceSponsor } from './resource-sponsor'
import { FeedSponsor } from '../rss/feed-sponsor'
import { EditorialPage, action, heading, overline } from '../editorial/frame'
import { metadataFor } from '../seo'
import { contactEmail, githubSponsorsUrl, sponsorPath, sponsorshipUrl } from '../shared'

const title = 'Sponsor CSBuddy'
const description =
  'Help readers discover personal blogs and technical writing. Support the CSBuddy archive and RSS reader through GitHub Sponsors or a labeled placement.'
export const metadata = metadataFor({
  title: title + ' | CSBuddy',
  description,
  path: sponsorPath,
  canonical: sponsorPath
})

const spotHeading = 'text-[clamp(24px,2.5vw,34px)] font-semibold leading-tight tracking-[-.04em]'
const previewLabel = 'flex items-center gap-2 text-[13px] font-medium text-(--soft) [&_svg]:size-4'
const liveLink = 'w-fit shrink-0 gap-1.5 font-medium text-(--mint-11)! hover:underline'
const spotHeader = 'mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3'
const caption = 'mt-2! max-w-[65ch] text-base leading-relaxed text-(--soft)'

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
            <h1 className="text-[clamp(40px,5.65vw,82px)]! leading-[.9]! tracking-[-.082em]!">
              Keep learning
              <br />
              <em className="font-serif font-normal tracking-[-.065em]">open.</em>
            </h1>
            <p className="mt-6! max-w-[41ch] text-[clamp(16px,1.5vw,20px)] leading-relaxed">
              Help more readers discover technical writing on personal blogs and keep up with the
              authors they find on <Wordmark />.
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

      <section className="grid gap-4 border-0 border-b border-solid border-(--line) py-[clamp(32px,4vw,60px)] md:grid-cols-[1fr_2fr] md:gap-10">
        <h2 className={spotHeading}>What your support makes possible</h2>
        <div className="grid max-w-[64ch] gap-4 text-[clamp(16px,1.4vw,20px)] leading-relaxed text-(--soft)">
          <p>
            I prefer reading technical articles to watching videos. Finding a good personal blog
            often meant stumbling across a link someone else had shared. I built <Wordmark /> for
            myself, then made it public so other readers could find those writers more easily.
          </p>
          <p>
            As reading becomes a bigger part of the project, your support helps pay for hosting,
            keep links up to date and run the RSS reader. That way, someone who discovers a blog
            today can come back for the author’s next post.
          </p>
          <p className="text-base">
            We work directly with sponsors and label every placement. Sponsorship has no influence
            on which resources we list or how we rank them.
          </p>
        </div>
      </section>
      <section id="placements" className="pt-[clamp(36px,5vw,72px)]">
        <h2 className={heading}>Sponsored placements</h2>
        <p className="mt-4! max-w-[65ch] text-[clamp(16px,1.5vw,20px)] leading-relaxed text-(--soft)">
          The one requirement is relevance to computer science. Share something useful with people
          learning, teaching or working in the field.
        </p>
        <article id="resources-spot" className="@container mt-10">
          <div className={spotHeader}>
            <div>
              <h3 className={spotHeading}>Resources spotlight</h3>
              <p className={caption}>
                A wide card above the archive results. Help readers find a hands-on lab, a study
                group or a tool for their next build.
              </p>
            </div>
            <a href="/resources" className={liveLink}>
              View in Resources <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <ResourceSponsor preview />
        </article>

        <article
          id="rss-spot"
          className="mt-10 border-0 border-t border-solid border-(--line) pt-9"
        >
          <div className={spotHeader}>
            <div>
              <h3 className={spotHeading}>RSS Feed card</h3>
              <p className={caption}>
                One card near the top of the All tab. Reach readers while they catch up on news,
                whether you’re announcing an event, a release or a call for speakers.
              </p>
            </div>
            <a href="/rss" className={liveLink}>
              View in RSS Feed <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
            <figure className="m-0 flex min-w-0 flex-col gap-2.5">
              <figcaption className={previewLabel}>
                <LayoutGrid aria-hidden="true" />
                Grid
              </figcaption>
              <ul className="m-0 grid flex-1 list-none p-0">
                <FeedSponsor
                  view="grid"
                  example={{
                    title: 'Join a systems reading group',
                    description:
                      'Discuss one paper a month with other engineers. First up, database recovery.'
                  }}
                />
              </ul>
            </figure>
            <div className="grid min-w-0 content-center gap-5">
              <figure className="m-0 grid min-w-0 gap-2.5">
                <figcaption className={previewLabel}>
                  <List aria-hidden="true" />
                  List
                </figcaption>
                <ul className="m-0 grid list-none p-0">
                  <FeedSponsor
                    view="list"
                    example={{
                      title: 'Teach a workshop at Rust Weekend',
                      description: 'Propose a hands-on session for first-time Rust developers.'
                    }}
                  />
                </ul>
              </figure>
              <figure className="m-0 grid min-w-0 gap-2.5">
                <figcaption className={previewLabel}>
                  <AlignJustify aria-hidden="true" />
                  Compact
                </figcaption>
                <ul className="m-0 grid list-none p-0">
                  <FeedSponsor
                    view="compact"
                    example={{ title: 'Apply for a computer science scholarship' }}
                  />
                </ul>
              </figure>
            </div>
          </div>
        </article>
        <p id="preview-note" className="mt-4! text-[13px] leading-relaxed text-(--soft)">
          These examples use the same layouts as the live site. Select a card to request a
          placement.
        </p>
      </section>
      <section
        id="request"
        className="mt-[clamp(36px,5vw,72px)] flex flex-wrap items-center justify-between gap-6 rounded-[20px] bg-[#c8f0cf] p-[clamp(24px,3.5vw,48px)] text-[#102b22]"
      >
        <div className="max-w-[62ch]">
          <h2 className={spotHeading}>Request a placement</h2>
          <p className="mt-3! text-base leading-relaxed">
            Email a link and a sentence about who it would help. Include a preferred spot or dates
            if you have them. We’ll confirm availability, pricing and wording together.
          </p>
        </div>
        <a className={action + ' bg-[#103b2c] text-[#e3f9e9]! max-480:px-3'} href={sponsorshipUrl}>
          <Mail aria-hidden="true" /> {contactEmail}
        </a>
      </section>
      <section id="github-support" className="mt-10 flex flex-wrap items-center gap-5">
        <Heart aria-hidden="true" className="size-8! text-[#ffb3d2]" />
        <div className="max-w-[64ch]">
          <h2 className="text-2xl tracking-tight">Support CSBuddy on GitHub</h2>
          <p className="mt-2! leading-relaxed text-(--soft)">
            You can support the work without requesting a placement. The{' '}
            <a href="#footer-sponsors" className="inline! underline underline-offset-4">
              footer
            </a>{' '}
            credits public sponsors, both individuals and organizations.
          </p>
        </div>
        <a
          href={githubSponsorsUrl}
          className={action + ' border border-solid border-(--line) md:ml-auto'}
        >
          Go to GitHub Sponsors <ArrowUpRight aria-hidden="true" />
        </a>
      </section>
    </EditorialPage>
  )
}
