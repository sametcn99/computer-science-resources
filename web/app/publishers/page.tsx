import { crawlerUserAgent } from '../../../shared/crawler'
import { Contact, PolicyPage, policyMetadata } from '../editorial/policy'
export const metadata = policyMetadata('publishers')
export default function Publishers() {
  return (
    <PolicyPage
      name="publishers"
      sections={[
        [
          'preferences',
          'Choose how your work appears',
          <>
            <p>
              You can <a href="/bot#preferences">manage crawler and excerpt preferences</a> on your
              own host. For other requests, tell us the publication, the affected URLs and the
              change you want. You can keep a catalog listing while opting out of RSS, Atom and JSON
              Feed, request links without excerpts, limit excerpts to the reader or correct a
              byline. We review requests privately.
            </p>
            <p>
              <Contact />
            </p>
            <p>
              For a specific article or a rights concern, see{' '}
              <a href="/copyright">copyright and removal</a>.
            </p>
          </>
        ],
        [
          'discovery',
          'How we find articles',
          <p key="discovery">
            We start with public catalog pages, follow advertised RSS, Atom and JSON Feed links and
            use selected feed addresses. For some sections we read linked headlines and dates from
            public HTML indexes. We do not download full articles for the reader. Catalog previews
            and icons are collected separately.
          </p>
        ],
        [
          'display',
          'What readers see',
          <p key="display">
            Each article links to its original publisher. We display the title, source, date,
            available author name and a plain-text excerpt of up to 240 characters from the feed. We
            may shorten text or remove markup. Some entries include topics and discussion links.
            Referral parameters help publishers identify visits from CSBuddy.
          </p>
        ],
        [
          'distribution',
          'Where posts can appear',
          <p key="distribution">
            Posts and excerpts can appear on the website, in the public JSON export, in API and
            agent results, on Telegram and through personal feeds and webhooks. Publisher
            restrictions can limit excerpts or exclude a source. Selected detail pages can appear in
            search results during the article window. We exclude pages with reader-only excerpts
            from our RSS sitemap and request that search engines skip them. The{' '}
            <a href="/terms">terms of use</a> describe rights in third-party content.
          </p>
        ],
        [
          'retention',
          'How long we keep posts',
          <p key="retention">
            The reader selects up to 20 dated items per feed from the last 30 days. An article can
            leave that list sooner. Detail links and delivery records expire within the 30-day
            article window. Catalog listings are maintained separately. Browser saves and delivered
            messages can last longer.
          </p>
        ],
        [
          'crawler',
          'Recognize our crawler',
          <>
            <p>
              <code>{crawlerUserAgent}</code>
            </p>
            <p>
              See <a href="/bot">CSBuddyBot</a> for request frequency,{' '}
              <a href="/bot#robots">robots.txt rules</a> and how to report unexpected traffic. For
              feed issues, see our <a href="/docs/rss-quality">RSS &amp; Atom quality guide</a>.
            </p>
          </>
        ]
      ]}
    />
  )
}
