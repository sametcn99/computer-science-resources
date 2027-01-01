import { PolicyPage, policyMetadata } from '../editorial/policy'
import { repo } from '../shared'
export const metadata = policyMetadata('terms')
export default function Terms() {
  return (
    <PolicyPage
      name="terms"
      sections={[
        [
          'scope',
          'Using CSBuddy',
          <p key="scope">
            Use the catalog, RSS reader, public API and Connections for lawful discovery and
            integration. Respect access restrictions, rate limits and publisher terms. Do not bypass
            verification, overload services, send unsolicited messages or connect destinations you
            are not authorized to manage.
          </p>
        ],
        [
          'rights',
          'Content and attribution',
          <>
            <p>
              The application and original editorial catalog are available under{' '}
              <a href={repo + '/blob/main/LICENSE'}>AGPL-3.0-only</a>. Article titles, excerpts,
              publisher metadata, linked materials, icons and trademarks remain subject to their
              respective owners’ rights and licenses. See the{' '}
              <a href="/notices">software licenses and notices</a> for individual components.
            </p>
            <p>
              Access through this site, an API, a feed or a webhook grants no additional permission
              to reproduce, redistribute or commercialize third-party work. Preserve attribution and
              original links, check applicable terms and obtain permission where required. See{' '}
              <a href="/copyright">copyright and removal</a>.
            </p>
          </>
        ],
        [
          'api',
          'API and delivery clients',
          <p key="api">
            Use conditional requests and pagination. Handle empty excerpts, corrections, expired
            links and removals. Refresh cached copies and honor restrictions. Protect personal feed
            links, recovery files, keys and destination credentials. Only send data to intended
            recipients. Delete unused connections and revoke exposed credentials with the provider.
          </p>
        ],
        [
          'external',
          'External services and sponsorship',
          <p key="external">
            Publishers control their content, prices and availability. A listing or link does not
            imply endorsement. We label sponsored placements. Sponsorship does not determine
            editorial selection or ranking. Check the original publication for current information.
          </p>
        ],
        [
          'changes',
          'Availability and changes',
          <p key="changes">
            Feeds may be incomplete or delayed. We may update these terms, restrict abusive access
            or remove listings. The date above identifies the latest revision. See{' '}
            <a href="/privacy">privacy</a> for contact details and data controls.
          </p>
        ]
      ]}
    />
  )
}
