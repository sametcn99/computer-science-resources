import { useEffect, useState, useRef } from 'react'
import type { Summary } from '../metrics/schema'
import { type Filters, dateIssue, day, iso, query, readFilters } from './format'

type Reading = { key: string; data?: Summary; failed?: boolean }

export function useAnalytics() {
  const [today, setToday] = useState(() => iso(Date.now()))
  const [filters, setFilters] = useState<Filters>()
  const [reading, setReading] = useState<Reading>({ key: '' })
  const retry = useRef<() => void>(() => {})
  useEffect(() => {
    function restore() {
      const now = iso(Date.now())
      setToday(now)
      setFilters(readFilters(new URLSearchParams(location.search), now))
    }
    restore()
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  function update(values: Partial<Filters>) {
    if (!filters) return
    const next = { ...filters, ...values }
    const url = location.pathname + query(next) + location.hash
    if (url !== location.pathname + location.search + location.hash)
      history.replaceState(null, '', url)
    setFilters(next)
  }
  const range = filters?.range ?? { days: 7 }
  const from = 'days' in range ? iso(Date.parse(today) - (range.days - 1) * day) : range.from
  const to = 'days' in range ? today : range.to
  const issue = dateIssue(from, to, today)
  const key = filters && !issue ? from + '|' + to : ''
  useEffect(() => {
    if (!key) return
    let closed = false
    let request: AbortController | undefined
    async function refresh() {
      if (document.hidden || request || closed) return
      const now = iso(Date.now())
      if (now !== today) {
        setToday(now)
        return
      }
      const controller = new AbortController()
      request = controller
      const deadline = setTimeout(() => controller.abort(), 8500)
      try {
        const res = await fetch('/api/analytics/summary?from=' + from + '&to=' + to, {
          credentials: 'omit',
          signal: controller.signal
        })
        if (!res.ok) throw Error()
        const data: Summary = await res.json()
        if (!data.publisherSince || data.from !== from || data.to !== to || !data.daily?.length)
          throw Error()
        if (!closed) setReading({ key, data })
      } catch {
        if (!closed)
          setReading((s) => ({ key, failed: true, data: s.key === key ? s.data : undefined }))
      } finally {
        clearTimeout(deadline)
        request = undefined
      }
    }
    retry.current = refresh
    void refresh()
    const timer = setInterval(refresh, 5000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      closed = true
      request?.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [key, from, to, today])
  const data = key === reading.key ? reading.data : undefined
  const failed = key === reading.key && reading.failed
  return { filters, update, today, from, to, issue, data, failed, retry: () => retry.current() }
}
