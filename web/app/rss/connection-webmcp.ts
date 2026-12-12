import { useEffect, useEffectEvent } from 'react'
import type { Config, Connection } from '../../../shared/connections'
import { browserRegistry, useRegistration } from '../webmcp/register'

export type ConnectionView = {
  tab: 'My connections' | 'Import' | 'Recipes'
  edit?: Connection | null
  draft?: Config
  message?: string
  id?: string
}
export type Drawer = { blocked: boolean; open: (view: ConnectionView) => void }

export function useConnectionTools(drawer: Drawer) {
  const current = useEffectEvent(() => drawer)
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) return
    const registration = new AbortController()
    const { signal } = registration
    const ready = import('./connection-actions')
      .then(async ({ connectionTools }) => {
        if (signal.aborted) return
        await Promise.all(
          connectionTools(current, signal).map((tool) => registry.registerTool(tool, { signal }))
        )
        if (!signal.aborted) useRegistration.setState({ connections: 'ready' })
      })
      .catch(() => {
        if (!signal.aborted) {
          registration.abort()
          useRegistration.setState({ connections: 'failed' })
        }
      })
    registry.waitForToolsUntil?.(ready)
    return () => {
      registration.abort()
      useRegistration.setState({ connections: 'off' })
    }
  }, [])
}
