import { useEffect, useState } from 'react'
import type { Brief } from '../discovery/brief'

type Part = 'posts' | 'resources'
type Request = { part?: Part; cursor?: number; version?: string }
export function useBrief(active: boolean) {
  const [data, show] = useState<Brief>()
  const [request, load] = useState<Request>({})
  const [loading, busy] = useState(active)
  const [failed, error] = useState(false)
  const [restarted, restart] = useState(false)
  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const { signal } = controller
    async function read({ part, version, cursor }: Request, replacing = false): Promise<void> {
      const params =
        part && version && cursor
          ? '?' + new URLSearchParams({ part, version, cursor: String(cursor) })
          : ''
      const response = await fetch('/discovery/brief.json' + params, {
        signal,
        credentials: 'omit'
      })
      if (signal.aborted) return
      if (response.status === 409 && part) {
        // An invalidated publication can include a publisher removal. Clear
        // both sections even if the request for its replacement goes offline.
        show(undefined)
        return read({}, true)
      }
      if (!response.ok) throw Error()
      const page: Brief = await response.json()
      if (signal.aborted) return
      if (replacing) restart(true)
      show((old) => {
        if (!old || !part || page.version !== old.version) return page
        return part === 'posts'
          ? { ...old, posts: old.posts.concat(page.posts), nextPosts: page.nextPosts }
          : {
              ...old,
              resources: old.resources.concat(page.resources),
              nextResources: page.nextResources
            }
      })
    }
    error(false)
    restart(false)
    busy(true)
    void read(request)
      .catch(() => {
        if (!signal.aborted) error(true)
      })
      .finally(() => {
        if (!signal.aborted) busy(false)
      })
    return () => controller.abort()
  }, [request, active])
  function more(part: Part) {
    const cursor = part === 'posts' ? data?.nextPosts : data?.nextResources
    if (!loading && cursor) load({ part, version: data?.version, cursor })
  }
  return {
    data,
    loading,
    failed,
    restarted,
    more,
    retry: () => load(failed && data ? { ...request } : {})
  }
}
export function useClock() {
  const [now, setNow] = useState<number>()
  useEffect(() => {
    let timer: number | undefined
    function tick() {
      clearTimeout(timer)
      if (document.visibilityState !== 'visible') return
      const stamp = Date.now()
      setNow(stamp)
      timer = window.setTimeout(tick, 60000 - (stamp % 60000) + 25)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}
