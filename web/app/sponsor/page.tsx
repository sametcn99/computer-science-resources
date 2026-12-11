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
import { Shell } from '../library'
import { metadataFor, schemaPage } from '../seo'
import { contactEmail, githubSponsorsUrl, sponsorPath, sponsorshipUrl } from '../shared'
import './sponsor.css'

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
      <div className="sponsor-page">
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD for structured data.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
        />
        <section className="sponsor-hero">
          <HeartHandshake aria-hidden="true" />
          <h1>{title}</h1>
          <p>
            Help maintain the open-source computer science archive, or introduce your project to
            readers who browse Resources and follow the RSS Feed.
          </p>
          <div className="sponsor-actions">
            <a className="sponsor-primary" href="#placements">
              Compare placements <ArrowDown aria-hidden="true" />
            </a>
            <a href={githubSponsorsUrl}>
              Sponsor on GitHub <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </section>

        <section id="placements" aria-labelledby="placement-heading">
          <h2 id="placement-heading">Sponsored placements</h2>
          <p>Both spots are arranged directly by email and labeled as sponsored on the site.</p>
          <div className="sponsor-placements">
            <article id="resources-spot" className="sponsor-placement">
              <div className="sponsor-placement-icon">
                <PanelsTopLeft aria-hidden="true" />
              </div>
              <h3>Resources spotlight</h3>
              <p>
                A wide card above Popular Picks on the first page of eligible Resources collections.
                It can include your name, logo, a short headline, a description and a link to your
                project.
              </p>
              <p>
                This spot fits a course, developer tool or learning platform with a clear
                introduction. For example, a database course could link directly to a free practice
                lab.
              </p>
              <div className="sponsor-example sponsor-example-resources">
                <span>Example · Sponsored</span>
                <strong>Practice SQL with production-style datasets</strong>
                <p>Start a database lab and build increasingly complex queries.</p>
              </div>
            </article>
            <article id="rss-spot" className="sponsor-placement">
              <div className="sponsor-placement-icon">
                <Rss aria-hidden="true" />
              </div>
              <h3>RSS Feed card</h3>
              <p>
                A sponsored card near the top of the reader’s All tab, alongside articles. It
                follows the selected grid, list or compact view and links to a project or
                announcement.
              </p>
              <p>
                This spot fits a release, event or article with a specific date or call to action.
                For example, a tool team could link to release notes for a new open-source debugger.
              </p>
              <div className="sponsor-example sponsor-example-rss">
                <span>Example · Sponsored</span>
                <strong>Try the new trace debugger</strong>
                <p>Read the release notes and run the getting-started example.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="sponsor-contact" aria-labelledby="sponsor-contact-heading">
          <h2 id="sponsor-contact-heading">Request a placement</h2>
          <p>
            Email <a href={sponsorshipUrl}>{contactEmail}</a> with your project name and URL, the
            spot you want, your preferred dates, and a short description. Include a logo link or
            attachment if you have one.
          </p>
          <blockquote>
            Hi Samet, we’re launching a Git course and would like the Resources spotlight for one
            week in February. Here’s the course link, a square logo and a short description for the
            card.
          </blockquote>
          <p>We’ll confirm availability, timing, pricing and the final copy by email.</p>
          <a className="sponsor-primary" href={sponsorshipUrl}>
            <Mail aria-hidden="true" /> Email about a spot
          </a>
        </section>

        <section className="sponsor-github" aria-labelledby="sponsor-community-heading">
          <Code2 aria-hidden="true" />
          <div>
            <h2 id="sponsor-community-heading">Support the project on GitHub</h2>
            <p>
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
