import { enabled } from './discovery/features'
import { Invite } from './discord-preview'
import { discordInvite } from '../../shared/discord-bot'
import { policies, policyNames } from './editorial/policies'
import { publicChannel } from '../../shared/telegram-channel'
import { Wordmark } from './wordmark'
import { ArrowRight, ArrowUp, ArrowUpRight, HeartHandshake, Send, Star } from 'lucide-react'
import { all, sections } from './catalog'
import { SiteLink } from './navigation'
import { SponsorDirectory } from './sponsor/directory'
import sponsorSnapshot from './sponsor/github-sponsors.json'
import {
  brandSpritePath,
  githubSponsorsUrl,
  origin,
  repo,
  siteLogoPath,
  sponsorPath
} from './shared'

// Single-topic collections already have a link in the category list.
const topics = sections
  .filter((section) => section.topics.length > 1)
  .map((section) => {
    const topic = section.topics.reduce((a, b) => (a.count >= b.count ? a : b))
    return { name: topic.name, path: '/resources/' + section.id + '/' + topic.id }
  })
  .slice(0, 5)
const community = [
  ['Suggest a collection', 'issues/new?template=resource.yml'],
  ['Correct a listing', 'issues/new?template=correction.yml'],
  ['Contribution guide', 'blob/main/CONTRIBUTING.md'],
  ['Catalog analytics', 'blob/main/docs/catalog-analytics.md'],
  ['Report an issue', 'issues/new/choose'],
  ['Accessibility', 'blob/main/ACCESSIBILITY.md']
]

const project = [
  ['Analytics', '/analytics'],
  ['About CSBuddy', '/about'],
  ['Sponsor', sponsorPath],
  ...(enabled('tools') ? [['Developer Toolbox', '/tools']] : []),
  ['Documentation', '/docs'],
  ['API reference', '/api-reference'],
  ['AI agent guide', '/agents'],
  ['Markdown index', '/llms.txt'],
  ['Sitemap', '/sitemap.xml']
]

const searchPreferences = [
  {
    label: 'Add to favorites on Google',
    href: 'https://www.google.com/preferences/favorites?q=csbuddy.dev',
    hint: 'Select csbuddy.dev if Google lists it.'
  },
  {
    label: 'Brave Search',
    href: 'https://search.brave.com/search?q=csbuddy.dev',
    hint: 'Open Rerank and give csbuddy.dev a thumbs up.'
  },
  {
    label: 'Kagi',
    href: 'https://kagi.com/settings/user_ranked',
    hint: 'Add csbuddy.dev and choose Raise.'
  }
]

export default function Footer() {
  const telegram = publicChannel(origin)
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
          className="footer-grid grid grid-cols-[1.35fr_2fr_1.15fr_0.9fr_1fr] gap-[clamp(16px,2vw,36px)] pt-9 pb-5
            max-1200:grid-cols-[2fr_1.2fr_1fr_1.1fr] max-950:grid-cols-2 max-950:gap-6 max-730:pt-6 max-730:pb-3 max-730:gap-x-4"
        >
          <div className="footer-about max-1200:col-span-full max-1200:grid max-1200:grid-cols-[1fr_auto] max-1200:gap-x-6 max-620:block">
            <div>
              <SiteLink href="/" className="footer-brand text-(--slate-12) gap-[8px] text-[21px]">
                <img src={siteLogoPath} width="29" height="29" alt="" />
                <Wordmark />
              </SiteLink>
              <p className="mt-3 mb-2 max-w-[34ch] leading-relaxed max-1200:max-w-[58ch]">
                A community-maintained archive of computer science courses, coding exercises, labs
                and research papers.
              </p>
              <SiteLink
                className="footer-browse text-(--mint-11) font-[570] gap-[8px]"
                href="/resources"
              >
                Browse all {all.length} resources <ArrowRight aria-hidden="true" />
              </SiteLink>
            </div>
            <div className="mt-2 max-1200:mt-0 max-620:mt-2">
              <div className="flex flex-wrap items-center gap-x-4">
                <a href={repo} className="footer-github [&_svg]:size-[16px]">
                  <svg aria-hidden="true">
                    <use href={brandSpritePath + '#github'} />
                  </svg>
                  Source code
                </a>
                <a href={repo + '/blob/main/LICENSE'}>AGPL 3.0</a>
              </div>
              <div className="flex flex-wrap gap-x-4">
                {telegram && (
                  <a
                    href={'https://t.me/' + telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Telegram channel for CSBuddy"
                    className="text-(--mint-11) font-[570]"
                  >
                    <Send aria-hidden="true" /> Telegram channel <ArrowUpRight aria-hidden="true" />
                  </a>
                )}
                <Invite
                  url={discordInvite()}
                  label="Discord bot"
                  className="text-(--mint-11) font-[570]"
                />
              </div>
            </div>
          </div>
          <nav
            className="footer-categories [&_ul]:columns-2 [&_ul]:gap-x-[16px] max-950:col-span-full"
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
                <li>
                  <SiteLink href="/rss">RSS Feed</SiteLink>
                </li>
                {topics.map((topic) => (
                  <li key={topic.path}>
                    <SiteLink href={topic.path}>{topic.name}</SiteLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <nav aria-labelledby="footer-project">
            <h2 id="footer-project">Project</h2>
            <ul>
              {project.map(([label, href]) => (
                <li key={href}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <nav
            aria-labelledby="footer-community"
            className="max-950:col-span-full max-950:[&_ul]:columns-2 max-950:[&_ul]:gap-x-4"
          >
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
          {origin === 'https://csbuddy.dev' && (
            <section
              aria-labelledby="footer-search"
              className="col-span-full grid grid-cols-[auto_1fr] gap-x-10 border-t border-(--line) pt-5
                max-1200:grid-cols-1 max-1200:gap-y-1"
            >
              <h2 id="footer-search" className="flex items-center self-start gap-2">
                <Star className="text-(--amber-11)" aria-hidden="true" />
                See more CSBuddy in search
              </h2>
              <ul className="grid grid-cols-[1fr_1.3fr_1fr] gap-x-5 max-730:grid-cols-1 max-730:gap-y-2">
                {searchPreferences.map(({ label, href, hint }) => (
                  <li key={href}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-(--mint-11) font-[570]"
                    >
                      {label} <ArrowUpRight aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <p>{hint}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <nav
            aria-label="Policies"
            className="col-span-full flex flex-wrap items-center justify-center gap-x-6 border-t border-(--line) pt-3"
          >
            {policyNames.map((key) => (
              <a key={key} href={'/' + key}>
                {policies[key].title}
              </a>
            ))}
          </nav>
          <a className="footer-top col-span-full justify-self-center" href="#top">
            Back to top <ArrowUp aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
