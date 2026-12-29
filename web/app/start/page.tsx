import Dashboard from './dashboard'
export const metadata = {
  title: 'Start | CSBuddy',
  description:
    'Search computer science resources, resume your reading queue and discover new technical writing.',
  robots: { index: false, follow: false }
}
export default function Page() {
  return <Dashboard />
}
