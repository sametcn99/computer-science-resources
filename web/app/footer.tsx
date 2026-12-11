import { ArrowRight, ArrowUp, ArrowUpRight, HeartHandshake, ImagePlus } from 'lucide-react'
import { all, sections } from './catalog'
import { SiteLink } from './navigation'
import { repo, siteLogoPath, siteName } from './shared'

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
const sponsorsUrl = 'https://github.com/sponsors/sametcn99'

export default function Footer() {
  return (
    <footer id="archive-footer" tabIndex={-1}>
      <div className="footer-inner">
        <section className="footer-sponsors" aria-labelledby="footer-sponsors">
          <div className="footer-sponsors-heading">
            <h2 id="footer-sponsors">Community sponsorship</h2>
            <a href={sponsorsUrl} className="footer-sponsors-cta">
              <HeartHandshake aria-hidden="true" />
              Sponsor on GitHub
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <a href={sponsorsUrl} className="footer-sponsors-link">
            <span className="sr">Sponsor CSBuddy on GitHub</span>
            <ul className="footer-sponsor-slots" aria-hidden="true">
              {['one', 'two', 'three', 'four'].map((slot) => (
                <li key={slot}>
                  <ImagePlus />
                  <span>Your logo here</span>
                </li>
              ))}
            </ul>
          </a>
        </section>
        <div className="footer-grid">
          <div className="footer-about">
            <SiteLink href="/" className="footer-brand">
              <img src={siteLogoPath} width="28" height="28" alt="" />
              {siteName}
            </SiteLink>
            <p>
              A community-maintained archive of computer science courses, coding exercises, labs and
              research papers.
            </p>
            <SiteLink className="footer-browse" href="/">
              Browse all {all.length} resources <ArrowRight aria-hidden="true" />
            </SiteLink>
          </div>
          <nav className="footer-categories" aria-labelledby="footer-categories">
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
        <div className="footer-bottom">
          <a href={repo} className="footer-github">
            <svg aria-hidden="true">
              <use href="/brands.svg#github" />
            </svg>
            GitHub
          </a>
          <a href={repo + '/blob/main/LICENSE'}>Apache 2.0</a>
          <a href="/sitemap.xml">Sitemap</a>
          <a href="/llms.txt">AI agent guide</a>
          <a className="footer-top" href="#top">
            Back to top <ArrowUp aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
