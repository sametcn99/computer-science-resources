import { siteName } from './shared'
import { SiteLink } from './navigation'
import { PageContent } from './library'

export const metadata = {
  title: 'Page not found | ' + siteName,
  description:
    'This page is unavailable. Browse the computer science resource archive to find courses, labs and exercises.'
}
export default function Missing() {
  return (
    <PageContent className="empty">
      <h1>Page not found</h1>
      <SiteLink href="/">Browse all resources</SiteLink>
    </PageContent>
  )
}
