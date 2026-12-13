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
              Tell us the publication, the affected URLs and the change you want. You can keep a
              catalog listing while opting out of RSS, request links without excerpts, limit
              excerpts to the reader or correct a byline. We review requests privately.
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
            We start with public catalog pages, follow advertised RSS or Atom feeds and use selected
            feed addresses. For some sections we read linked headlines and dates from public HTML
            indexes. We do not fetch full article pages to populate RSS detail pages. Catalog
            previews and icons are collected separately.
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
            restrictions can limit excerpts or exclude a source. The{' '}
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
              <code>CSBuddyPreview/1.0 (+https://csbuddy.dev/publishers)</code>
            </p>
            <p>
              Successful feed refreshes normally run every 10 minutes to 24 hours. We use
              conditional requests where supported and back off on errors. If requests cause
              problems, send us the public feed address and an approximate time. See our{' '}
              <a href="/docs/rss-quality">RSS quality guide</a>.
            </p>
          </>
        ]
      ]}
    />
  )
}
