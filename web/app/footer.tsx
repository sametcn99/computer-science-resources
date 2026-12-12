import { Wordmark } from './wordmark'
import { ArrowRight, ArrowUp, ArrowUpRight, HeartHandshake } from 'lucide-react'
import { all, sections } from './catalog'
import { SiteLink } from './navigation'
import { SponsorDirectory } from './sponsor/directory'
import sponsorSnapshot from './sponsor/github-sponsors.json'
import { brandSpritePath, githubSponsorsUrl, repo, siteLogoPath, sponsorPath } from './shared'

// Single-topic collections already have a link in the category list.
const topics = sections
  .filter((section) => section.topics.length > 1)
  .map((section) => {
    const topic = section.topics.reduce((a, b) => (a.count >= b.count ? a : b))
    return { name: topic.name, path: '/resources/' + section.id + '/' + topic.id }
  })
  .slice(0, 5)
const community = [
  ['Suggest a resource', 'issues/new?template=resource.yml'],
  ['Correct a listing', 'issues/new?template=correction.yml'],
  ['Contribution guide', 'blob/main/CONTRIBUTING.md'],
  ['Catalog analytics', 'blob/main/docs/catalog-analytics.md'],
  ['Report an issue', 'issues/new?template=bug.yml'],
  ['Accessibility', 'blob/main/ACCESSIBILITY.md']
]

export default function Footer() {
  return (
    <footer
      className="[footer:where(&)_a:hover]:text-(--accent) [footer:where(&)_a:hover]:[text-decoration:underline]
        [footer:where(&)_a:hover]:underline-offset-4 [footer:where(&)_svg]:size-[14px]
        [footer:where(&)]:[border-top:1px_solid_var(--line)] [footer:where(&)]:[background:var(--slate-2)]
        [footer:where(&)]:text-(--soft) [footer:where(&)]:text-[13px] [footer:where(&)_a]:w-fit [footer:where(&)_a]:max-w-full
        [footer:where(&)_a]:gap-[5px] [footer:where(&)_a]:min-h-[33px] [footer:where(&)_a]:wrap-anywhere
        [footer:where(&)_a:focus-visible]:[text-decoration:underline] [footer:where(&)_a:focus-visible]:underline-offset-4
        [footer:where(&)_h2]:text-(--slate-12) [footer:where(&)_h2]:text-[14px] [footer:where(&)_h2]:font-[620]
        [footer:where(&)_h2]:leading-[33px] [footer:where(&)_h2]:mb-[8px] [footer:where(&)_ul]:m-0 [footer:where(&)_ul]:p-0
        [footer:where(&)_ul]:[list-style:none] [footer:where(&)_li]:break-inside-avoid [footer:where(&)_nav_svg]:opacity-[0.68]
        max-730:[footer:where(&)_a]:min-h-[40px] max-730:[footer:where(&)_nav_a]:p-[5px_0]"
      id="archive-footer"
      tabIndex={-1}
    >
      <div className="footer-inner max-w-[1640px] p-[0_var(--gap)] m-auto">
        <section
          className="footer-sponsors p-[26px_0_20px] [border-bottom:1px_solid_var(--line)] text-center"
          aria-labelledby="footer-sponsors"
        >
          <div
            className="footer-sponsors-heading flex justify-center items-center flex-wrap gap-[4px_12px] [&_h2]:m-0 [&_h2]:text-(--soft)
              [&_h2]:text-[13px] [&_h2]:leading-normal"
          >
            <h2 id="footer-sponsors">GitHub Sponsors</h2>
            <a
              href={githubSponsorsUrl}
              className="footer-sponsors-cta [.footer-sponsors_a&]:min-h-[32px] [.footer-sponsors_a&]:gap-[6px]
                [.footer-sponsors_a&]:p-[0_11px] [.footer-sponsors_a&]:[border:1px_solid_#d84d875e]
                [.footer-sponsors_a&]:rounded-[999px] [.footer-sponsors_a&]:[background:#d84d871c]
                [.footer-sponsors_a&]:text-[#ffb3d2] [.footer-sponsors_a&]:text-[12px] [.footer-sponsors_a&]:font-[610]
                [.footer-sponsors_a&]:[text-decoration:none] [&_svg:last-child]:size-[12px]
                [.footer-sponsors_a&:hover]:border-[#d84d87a6] [.footer-sponsors_a&:hover]:[background:#d84d8733]"
            >
              <HeartHandshake aria-hidden="true" />
              Sponsor on GitHub
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <SponsorDirectory sponsors={sponsorSnapshot} />
        </section>
        <div
          className="footer-grid grid grid-cols-[1.3fr_1.65fr_1.15fr_1fr] gap-[clamp(20px,3vw,54px)] p-[40px_0_34px]
            max-1050:grid-cols-[1.6fr_1.2fr_1fr] max-730:grid-cols-[1fr_1fr] max-730:p-[28px_0]
            max-730:gap-[20px_16px]"
        >
          <div
            className="footer-about [&_p]:max-w-[34ch] [&_p]:leading-[1.65] [&_p]:m-[12px_0] max-1050:col-span-full max-1050:flex
              max-1050:items-center max-1050:gap-[22px] max-1050:flex-wrap max-1050:[&_p]:max-w-[45ch]
              max-1050:[&_p]:flex-1 max-1050:[&_p]:m-0 max-730:block max-730:[&_p]:m-[10px_0_6px]"
          >
            <SiteLink href="/" className="footer-brand text-(--slate-12) gap-[8px] text-[21px]">
              <img src={siteLogoPath} width="29" height="29" alt="" />
              <Wordmark />
            </SiteLink>
            <p>
              A community-maintained archive of computer science courses, coding exercises, labs and
              research papers.
            </p>
            <SiteLink
              className="footer-browse text-(--mint-11) font-[570] gap-[8px] max-1050:ml-auto max-730:m-0"
              href="/resources"
            >
              Browse all {all.length} resources <ArrowRight aria-hidden="true" />
            </SiteLink>
          </div>
          <nav
            className="footer-categories [&_ul]:columns-2 [&_ul]:gap-x-[16px] max-730:col-span-full"
            aria-labelledby="footer-categories"
          >
            <h2 id="footer-categories">Categories</h2>
            <ul>
              {sections.map((section) => (
                <li key={section.id}>
                  <SiteLink href={'/resources/' + section.id}>{section.name}</SiteLink>
                </li>
              ))}
            </ul>
          </nav>
          {topics.length > 0 && (
            <nav aria-labelledby="footer-topics">
              <h2 id="footer-topics">Explore topics</h2>
              <ul>
                {topics.map((topic) => (
                  <li key={topic.path}>
                    <SiteLink href={topic.path}>{topic.name}</SiteLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <nav aria-labelledby="footer-community">
            <h2 id="footer-community">Community</h2>
            <ul>
              {community.map(([label, path]) => (
                <li key={path}>
                  <a href={repo + '/' + path}>
                    {label}
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="footer-bottom flex items-center flex-wrap gap-[6px_24px] p-[16px_0] [border-top:1px_solid_var(--line)] max-730:gap-[2px_16px]">
          <a href={repo} className="footer-github gap-[8px] [&_svg]:size-[17px]">
            <svg aria-hidden="true">
              <use href={brandSpritePath + '#github'} />
            </svg>
            Source code
          </a>
          <a href={repo + '/blob/main/LICENSE'}>AGPL 3.0</a>
          <a href="/sitemap.xml">Sitemap</a>
          <div className="flex items-center gap-x-[inherit]">
            <a href="/about">
              <span>
                About <Wordmark />
              </span>
            </a>
            <a href={sponsorPath}>Sponsor</a>
          </div>
          <a href="/docs">Documentation</a>
          <a href="/agents">AI agent guide</a>
          <a href="/api-reference">API reference</a>
          <a href="/llms.txt">Markdown index</a>
          <a className="footer-top gap-[8px] ml-auto" href="#top">
            Back to top <ArrowUp aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
