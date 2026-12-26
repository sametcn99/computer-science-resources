import { useEffect, useEffectEvent } from 'react'
import type { Filters } from '../rss/filters'
import { useRegistration } from './register'
import { browserRegistry, registerGroup } from './registry'

export function useRssTools(filters: Filters, preview: (next: Filters) => boolean) {
  const current = useEffectEvent(() => filters)
  const propose = useEffectEvent(preview)
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) return
    const stop = registerGroup(
      registry,
      async (signal) => {
        const { rssTools } = await import('./rss-tools')
        return rssTools(signal, current, propose)
      },
      (ok) => useRegistration.setState({ local: ok ? 'rss' : 'failed' })
    )
    return () => {
      stop()
      useRegistration.setState({ local: 'off' })
    }
  }, [])
}
