import Classic from './classic'
import { enabled } from '../discovery/features'
import Dashboard from './dashboard'
export const metadata = {
  title: 'Start | CSBuddy',
  description:
    'Search computer science resources, resume your reading queue and discover new technical writing.',
  robots: { index: false, follow: false }
}
export default function Page() {
  return enabled('workspace') && enabled('start') ? <Dashboard /> : <Classic />
}
