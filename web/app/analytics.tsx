'use client'
import { usePathname } from 'next/navigation'
export function Analytics({ url, siteId }: { url: string; siteId: string }) {
  const path = usePathname()
  return path === '/profile' || path === '/rss' || path?.startsWith('/rss/') ? null : (
    <script defer src={url} data-website-id={siteId} data-exclude-search="true" />
  )
}
