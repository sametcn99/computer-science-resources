import { siteName } from './shared'

export const metadata = {
  title: 'Page not found | ' + siteName,
  description:
    'This page is unavailable. Browse the computer science resource archive to find courses, labs and exercises.'
}
export default function Missing() {
  return (
    <main className="empty">
      <h1>Page not found</h1>
      <a href="/">Browse all resources</a>
    </main>
  )
}
