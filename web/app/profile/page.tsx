import { all, sections } from '../catalog'
import { Shell } from '../library'
import Profile from './profile'

export const metadata = {
  title: 'My profile | CSBuddy',
  description:
    'Manage favorite resources, saved posts, followed publishers and local reading settings.',
  robots: { index: false, follow: false }
}
export default function Page() {
  return (
    <Shell collection={{ base: '/profile' }} sections={sections} total={all.length}>
      <Profile />
    </Shell>
  )
}
