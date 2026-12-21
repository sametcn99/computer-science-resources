import { Wordmark } from '../wordmark'
import { Dashboard } from './dashboard'
export const metadata = {
  title: 'Analytics | CSBuddy',
  description:
    'Explore traffic, resources and reading activity on CSBuddy. Public, aggregated statistics from the last 90 days.'
}
export default function AnalyticsPage() {
  return (
    <main id="main" className="max-w-[1180px] mx-auto px-[var(--gap)] pt-6 pb-12">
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
