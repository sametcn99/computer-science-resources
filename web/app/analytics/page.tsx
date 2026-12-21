import { Wordmark } from '../wordmark'
import { Dashboard } from './dashboard'
import { metadataFor, schemaPage } from '../seo'

const path = '/analytics'
const title = 'Analytics | CSBuddy'
const description =
  'Explore traffic, resources and reading activity on CSBuddy. Public, aggregated statistics from the last 90 days.'
export const metadata = metadataFor({ title, description, path, canonical: path })
const schema = {
  ...schemaPage(path, path, title, description, [
    { name: 'Home', path: '/' },
    { name: 'Analytics', path }
  ]),
  '@type': 'WebPage'
}
export default function AnalyticsPage() {
  return (
    <main id="main" className="max-w-[1180px] mx-auto px-[var(--gap)] pt-6 pb-12">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Escaped JSON-LD.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <nav aria-label="Analytics" className="flex justify-between items-center mb-10 text-sm">
        <a href="/" className="gap-2">
          ← <Wordmark />
        </a>
        <a href="/privacy" className="text-(--soft) hover:text-(--accent)">
          Privacy policy ↗
        </a>
      </nav>
      <Dashboard />
    </main>
  )
}
