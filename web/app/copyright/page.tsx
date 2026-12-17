import { Contact, PolicyPage, policyMetadata } from '../editorial/policy'
export const metadata = policyMetadata('copyright')
export default function Copyright() {
  return (
    <PolicyPage
      name="copyright"
      sections={[
        [
          'contact',
          'Send a private request',
          <>
            <p>
              Write directly to the maintainer. You can use your own email app and do not need a
              GitHub account. Please keep personal information out of public issues.
            </p>
            <p>
              <Contact />
            </p>
          </>
        ],
        [
          'details',
          'What to include',
          <ol key="details">
            <li>
              Identify the work and link to the original publication. Include the CSBuddy page, feed
              item or Telegram message if available.
            </li>
            <li>
              Tell us how you are connected to the work. For a copyright claim, identify the right
              involved and explain the concern.
            </li>
            <li>
              Specify the change you want and its scope. Examples include correcting a credit,
              hiding an excerpt, limiting distribution, removing one post, stopping RSS, Atom and
              JSON Feed indexing or removing a catalog listing too.
            </li>
            <li>
              Provide a reply address. A message from the publication’s domain can help us verify
              the request. Please omit identity documents, passwords, bot tokens and private feed
              URLs.
            </li>
          </ol>
        ],
        [
          'review',
          'How we handle requests',
          <>
            <p>
              The maintainer reviews the affected links and may ask for clarification or proof of
              authority. We can restrict access while reviewing a claim. We check the reader,
              article history, public exports and pending deliveries, then reply with the outcome.
              Reply to the same thread to correct a mistake or request restoration.
            </p>
            <p>
              Include links to messages on our official channel for separate review. We cannot
              recall independent copies, screenshots, browser saves or messages already delivered to
              third-party destinations.
            </p>
          </>
        ],
        [
          'ownership',
          'Who owns the material',
          <p key="ownership">
            Authors and publishers retain their rights in their work. An excerpt is drawn from the
            publisher’s feed and may be shortened. CSBuddy’s software license does not grant a
            license to that work. See <a href="/publishers">publisher options</a> and{' '}
            <a href="/privacy">how we handle contact information</a>.
          </p>
        ]
      ]}
    />
  )
}
