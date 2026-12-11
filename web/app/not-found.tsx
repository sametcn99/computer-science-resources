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
    <PageContent
      className="empty text-center p-[80px_12px] [&_p]:m-[12px_0] [&_h2]:m-[12px_0] [&_a]:inline-flex [&_a]:text-(--accent)
        [&_button]:text-(--accent) [&_button]:font-[550] [&_button]:text-[13px] [&_button]:min-h-[32px] [&_button]:inline-flex
        [&_button:hover]:[text-decoration:underline] [&>:is(a,button)]:m-[0_10px]"
    >
      <h1>Page not found</h1>
      <p>
        This page may have moved or the selected filter may be empty. Choose a topic to see
        available resources.
      </p>
      <SiteLink href="/about#catalog">Subject index</SiteLink>
      <SiteLink href="/">Browse all resources</SiteLink>
    </PageContent>
  )
}
