'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode
} from 'react'
import { rememberPosition } from './archive-position'
import type { Screen } from './skeleton'

const Navigation = createContext<{
  go: (href: string) => void
  screen?: Screen
}>(null!)

export const useSiteNavigation = () => useContext(Navigation)

export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [target, setTarget] = useState<{ screen: Screen; from: string }>()
  const [visible, setVisible] = useState<typeof target>()
  const go = useCallback(
    (href: string) => {
      const url = new URL(href, location.href)
      if (url.href === location.href) return
      // On the same archive route, Next keeps the current Archive instance.
      // Apply link clicks through the same URL restoration path as Back/Forward.
      if (
        url.origin === location.origin &&
        url.pathname === '/resources' &&
        location.pathname === '/resources' &&
        !url.hash
      ) {
        history.pushState(null, '', url)
        window.dispatchEvent(new Event('csbuddy:archive'))
        window.scrollTo(0, 0)
        return
      }
      rememberPosition()
      // Crossing this boundary requires a new document and its own CSP.
      if (/^\/rss(?:\/|$)/.test(location.pathname) !== /^\/rss(?:\/|$)/.test(url.pathname)) {
        location.assign(href)
        return
      }
      if (url.pathname === '/') {
        setTarget(undefined)
        startTransition(() => router.push(href))
        return
      }
      setTarget({
        from: location.pathname,
        screen: url.pathname.startsWith('/resource/')
          ? 'resource'
          : url.pathname === '/rss'
            ? 'rss'
            : 'archive'
      })
      startTransition(() => router.push(href))
    },
    [router]
  )
  useEffect(() => {
    if (!pending || !target) return
    const timer = setTimeout(() => setVisible(target), 120)
    return () => clearTimeout(timer)
  }, [pending, target])
  const screen =
    pending && visible === target && target?.from === pathname ? target.screen : undefined
  const navigation = useMemo(() => ({ go, screen }), [go, screen])
  return <Navigation.Provider value={navigation}>{children}</Navigation.Provider>
}

// Start fetching the shared archive controls on intent, in parallel with
// navigation. Do not prefetch every category's server response.
export function prepareArchive() {
  if (location.pathname === '/')
    void import('./archive').catch(() => {
      // A speculative load can fail offline. The route still owns navigation.
    })
}

type SiteLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate' | 'scroll'> & {
  href: string
  beforeNavigate?: () => void
}

export function SiteLink({ href, beforeNavigate, prefetch = false, ...props }: SiteLinkProps) {
  const { go } = useSiteNavigation()
  const prepare = href.startsWith('/resources') ? prepareArchive : undefined
  return (
    <Link
      onPointerEnter={prepare}
      onFocus={prepare}
      {...props}
      href={href}
      prefetch={prefetch}
      onNavigate={(event) => {
        event.preventDefault()
        beforeNavigate?.()
        go(href)
      }}
    />
  )
}
