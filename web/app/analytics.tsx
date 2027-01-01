'use client'
import { parseUrl } from './browser-url'
import { origin } from './shared'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { acquisition, optedOut, send } from './metrics/client'
import { reportArticle } from './rss/events'
import { times, depths } from './metrics/schema'

type Payload = Record<string, unknown>
type Tracker = { track: (build: (original: Payload) => Payload) => void }
const tracker = () => (window as Window & { umami?: Tracker }).umami
let loading: Promise<void> | undefined
function load(url: string, siteId: string) {
  if (!loading)
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = url
      script.referrerPolicy = 'no-referrer'
      Object.assign(script.dataset, {
        websiteId: siteId,
        domains: new URL(origin).hostname,
        autoTrack: 'false',
        excludeSearch: 'true',
        excludeHash: 'true',
        doNotTrack: 'true'
      })
      script.onload = () => resolve()
      script.onerror = () => {
        loading = undefined
        reject()
      }
      document.head.append(script)
    })
  return loading
}
function safePath(path: string) {
  if (path.startsWith('/docs/')) return '/docs'
  if (/^\/rss\/post\/[0-9a-z]{8,10}-[a-f0-9]{32}$/.test(path)) return path
  if (/^\/(?:resource|resources)\/[\w./-]+$/.test(path)) return path
  return /^\/(?:rss|resources|profile|start|analytics|stats|about|bot|docs|api-reference|agents|privacy|publishers|terms|copyright|accessibility|contact|changelog|security|faq|computer-history|sponsor)?$/.test(
    path
  )
    ? path
    : '/other'
}
function externalReferrer() {
  const ref = parseUrl(document.referrer)
  return ref && ['http:', 'https:'].includes(ref.protocol) && ref.origin !== location.origin
    ? ref.origin
    : ''
}
export function Analytics({ url, siteId }: { url?: string; siteId?: string }) {
  const path = usePathname()
  const previous = useRef('')
  useEffect(() => {
    if (!path || path === '/tools' || path.startsWith('/tools/') || optedOut()) return
    const current = safePath(path)
    const old = previous.current
    const article = current.startsWith('/rss/post/')
    let active = 0,
      started = 0,
      depth = 0,
      finished = false
    function umami(name?: string, data?: Payload, referrer = '') {
      if (!url || !siteId || optedOut()) return
      void load(url, siteId)
        .then(() =>
          tracker()?.track((base) => ({
            ...base,
            url: location.origin + current,
            title: 'CSBuddy ' + current,
            referrer,
            ...(name ? { name, data } : {})
          }))
        )
        .catch(() => {})
    }
    function scroll() {
      const available = document.documentElement.scrollHeight - innerHeight
      if (available > 0) depth = Math.max(depth, Math.min(100, (100 * scrollY) / available))
    }
    function visibility() {
      if (started) active += Date.now() - started
      started = document.visibilityState === 'visible' ? Date.now() : 0
    }
    function begin(restored = false) {
      const mode = old || restored ? 'spa' : 'document'
      const referrer = old ? location.origin + old : externalReferrer()
      const fields = { mode, ...acquisition(old ? referrer : document.referrer) }
      if (article) void reportArticle(current.split('/').pop()!, 'view', fields)
      else send('page_view', { path: current, ...fields })
      umami(undefined, undefined, referrer)
      previous.current = current
      finished = false
      active = depth = started = 0
      visibility()
      scroll()
    }
    function finish() {
      if (finished) return
      finished = true
      visibility()
      if (active >= 1000)
        send('engagement', {
          duration:
            times[
              active < 10000 ? 0 : active < 30000 ? 1 : active < 60000 ? 2 : active < 180000 ? 3 : 4
            ],
          depth: depths[Math.floor(depth / 25)]
        })
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) begin(true)
    }
    function click(e: MouseEvent) {
      if (e.type === 'auxclick' && e.button !== 1) return
      const a =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>('a[data-umami-event]')
          : null
      if (!a) return
      const {
        umamiEvent: name,
        umamiEventPlacement: placement,
        umamiEventTopic: topic,
        umamiEventPrice: price
      } = a.dataset
      if (!placement || (name !== 'resource_open' && name !== 'source_visit')) return
      const resource = name === 'resource_open' ? a.pathname : current
      if (resource.startsWith('/resource/')) send(name, { path: resource, placement })
      umami(name, { placement, topic, price })
    }
    // Defer one task so Strict Mode can dispose its provisional effect.
    const task = setTimeout(() => begin(), 0)
    window.addEventListener('pageshow', restore)
    window.addEventListener('pagehide', finish)
    window.addEventListener('scroll', scroll, { passive: true })
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('click', click, true)
    document.addEventListener('auxclick', click, true)
    return () => {
      clearTimeout(task)
      finish()
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('pagehide', finish)
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('click', click, true)
      document.removeEventListener('auxclick', click, true)
    }
  }, [path, url, siteId])
  return null
}
