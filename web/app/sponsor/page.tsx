import {
  ArrowDown,
  ArrowUpRight,
  Code2,
  HeartHandshake,
  Mail,
  PanelsTopLeft,
  Rss
} from 'lucide-react'
import { all, sections } from '../catalog'
import { GuideHero } from '../guide-hero'
import { Shell } from '../library'
import { metadataFor, schemaPage } from '../seo'
import { contactEmail, githubSponsorsUrl, sponsorPath, sponsorshipUrl } from '../shared'

const sponsorPrimaryClasses = `[.sponsor-page_&]:inline-flex [.sponsor-page_&]:items-center [.sponsor-page_&]:gap-[8px] [.sponsor-page_&]:w-fit
    [.sponsor-page_&]:min-h-[40px] [.sponsor-page_&]:font-[650] [.sponsor-page_&]:p-[8px_14px] [.sponsor-page_&]:text-(--slate-1)
    [.sponsor-page_&]:rounded-[8px] [.sponsor-page_&]:[background:var(--mint-9)]
    [.sponsor-page_&:hover]:[background:var(--mint-10)] [.sponsor-contact>&]:mt-[12px]`
const sponsorPlacementClasses = `p-[clamp(16px,3vw,28px)] [border:1px_solid_var(--line)] rounded-[14px] [background:var(--slate-2)] flex flex-col gap-[10px]
    [&_h3]:m-0 [&_p]:m-0`
const sponsorExampleClasses = `grid gap-[8px] p-[16px] mt-auto [border:1px_solid_var(--slate-6)] rounded-[10px] [background:var(--slate-3)]
    [&>span]:text-(--mint-11) [&>span]:text-[12px] [&>span]:font-[650] [&>p]:text-[13px]`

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
  const schema = schemaPage(sponsorPath, sponsorPath, title, description, [
    { name: 'All resources', path: '/' },
    { name: title, path: sponsorPath }
  ])
  return (
    <Shell collection={{ base: sponsorPath }} sections={sections} total={all.length}>
      <div
        className="sponsor-page grid gap-[clamp(24px,4vw,44px)] max-w-[1120px] [&_h2]:m-[0_0_8px] [&_h2]:text-[clamp(20px,3vw,26px)]
          [&_p]:text-(--soft) [&_p]:leading-[1.65] [&_a]:text-(--mint-11) [&_a_svg]:size-[16px] [&_[id]]:scroll-mt-[100px]"
      >
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
        <GuideHero
          tone="mint"
          label="CSBuddy / Sponsorship"
          title={title}
          actions={
            <div
              className="sponsor-actions flex items-center flex-wrap gap-[14px] mt-[22px] [.sponsor-page_&_a]:inline-flex
              [.sponsor-page_&_a]:items-center [.sponsor-page_&_a]:gap-[8px] [.sponsor-page_&_a]:w-fit
              [.sponsor-page_&_a]:min-h-[40px] [.sponsor-page_&_a]:font-[650]"
            >
              <a className={`sponsor-primary ${sponsorPrimaryClasses}`} href="#placements">
                Compare placements <ArrowDown aria-hidden="true" />
              </a>
              <a href={githubSponsorsUrl}>
                Sponsor on GitHub <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
          }
          illustration={
            <>
              <div className="mb-4 flex items-center gap-2 font-mono text-xs text-(--mint-11)">
                <HeartHandshake /> Where your project appears
              </div>
              <a
                href="#resources-spot"
                className="mb-2 flex items-center gap-3 rounded-lg bg-(--mint-3) p-4"
              >
                <PanelsTopLeft />
                <strong>Resources spotlight</strong>
                <ArrowDown className="ml-auto" />
              </a>
              <a
                href="#rss-spot"
                className="flex items-center gap-3 rounded-lg bg-(--violet-3) p-4"
              >
                <Rss />
                <strong>RSS Feed card</strong>
                <ArrowDown className="ml-auto" />
              </a>
            </>
          }
        >
          Support the open-source computer science archive, or introduce your project to readers
          looking for their next course, tool or technical read.
        </GuideHero>

        <section id="placements" aria-labelledby="placement-heading">
          <h2 id="placement-heading">Sponsored placements</h2>
          <p className="max-w-[70ch]">
            Both spots are arranged directly by email and labeled as sponsored on the site.
          </p>
          <div className="sponsor-placements grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-[14px] mt-[16px]">
            <article id="resources-spot" className={`sponsor-placement ${sponsorPlacementClasses}`}>
              <div className="sponsor-placement-icon grid size-11 place-items-center rounded-xl bg-(--mint-3) text-(--mint-11)">
                <PanelsTopLeft aria-hidden="true" />
              </div>
              <h3>Resources spotlight</h3>
              <p className="max-w-[70ch]">
                A wide card above Popular Picks on the first page of eligible Resources collections.
                It can include your name, logo, a short headline, a description and a link to your
                project.
              </p>
              <p className="max-w-[70ch]">
                This spot fits a course, developer tool or learning platform with a clear
                introduction. For example, a database course could link directly to a free practice
                lab.
              </p>
              <div
                className={`sponsor-example sponsor-example-resources
                  [&.sponsor-example-resources]:[background:linear-gradient(130deg,var(--mint-3),var(--slate-3))]
                  ${sponsorExampleClasses}`}
              >
                <span>Example · Sponsored</span>
                <strong>Practice SQL with production-style datasets</strong>
                <p className="max-w-[70ch]">
                  Start a database lab and build increasingly complex queries.
                </p>
              </div>
            </article>
            <article id="rss-spot" className={`sponsor-placement ${sponsorPlacementClasses}`}>
              <div className="sponsor-placement-icon grid size-11 place-items-center rounded-xl bg-(--violet-3) text-(--violet-11)">
                <Rss aria-hidden="true" />
              </div>
              <h3>RSS Feed card</h3>
              <p className="max-w-[70ch]">
                A sponsored card near the top of the reader’s All tab, alongside articles. It
                follows the selected grid, list or compact view and links to a project or
                announcement.
              </p>
              <p className="max-w-[70ch]">
                This spot fits a release, event or article with a specific date or call to action.
                For example, a tool team could link to release notes for a new open-source debugger.
              </p>
              <div
                className={`sponsor-example sponsor-example-rss [&.sponsor-example-rss]:bg-(--violet-3) ${sponsorExampleClasses}`}
              >
                <span>Example · Sponsored</span>
                <strong>Try the new trace debugger</strong>
                <p className="max-w-[70ch]">
                  Read the release notes and run the getting-started example.
                </p>
              </div>
            </article>
          </div>
        </section>

        <section
          className="sponsor-contact p-[clamp(16px,3vw,28px)] [border:1px_solid_var(--line)] rounded-[14px] [background:var(--slate-2)]
            [&_p_a]:inline [&_p_a]:wrap-anywhere [&_blockquote]:max-w-[70ch] [&_blockquote]:m-[14px_0]
            [&_blockquote]:p-[12px_16px] [&_blockquote]:[border-inline-start:3px_solid_var(--mint-8)]
            [&_blockquote]:[background:var(--slate-3)] [&_blockquote]:text-(--slate-11) [&_blockquote]:leading-[1.6]"
          aria-labelledby="sponsor-contact-heading"
        >
          <h2 id="sponsor-contact-heading">Request a placement</h2>
          <p className="max-w-[70ch]">
            Email <a href={sponsorshipUrl}>{contactEmail}</a> with your project name and URL, the
            spot you want, your preferred dates, and a short description. Include a logo link or
            attachment if you have one.
          </p>
          <blockquote>
            Hi Samet, we’re launching a Git course and would like the Resources spotlight for one
            week in February. Here’s the course link, a square logo and a short description for the
            card.
          </blockquote>
          <p className="max-w-[70ch]">
            We’ll confirm availability, timing, pricing and the final copy by email.
          </p>
          <a className={`sponsor-primary ${sponsorPrimaryClasses}`} href={sponsorshipUrl}>
            <Mail aria-hidden="true" /> Email about a spot
          </a>
        </section>

        <section
          className="sponsor-github [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[8px] [&_a]:w-fit [&_a]:min-h-[40px] [&_a]:font-[650]
            p-[clamp(16px,3vw,28px)] [border:1px_solid_var(--line)] rounded-[14px] [background:var(--slate-2)] flex
            [align-items:start] gap-[12px] [&>svg]:flex-none [&>svg]:mt-[4px] [&>svg]:text-(--mint-11)"
          aria-labelledby="sponsor-community-heading"
        >
          <Code2 aria-hidden="true" />
          <div>
            <h2 id="sponsor-community-heading">Support the project on GitHub</h2>
            <p className="max-w-[70ch]">
              Sponsor @sametcn99 to help maintain CSBuddy. Public GitHub Sponsors are credited in
              the site footer, with separate groups for individuals and organizations. To book a
              Resources or RSS spot, use the email above.
            </p>
            <a href={githubSponsorsUrl}>
              Go to GitHub Sponsors <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>
    </Shell>
  )
}
