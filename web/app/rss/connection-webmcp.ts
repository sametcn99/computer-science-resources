import { useEffect, useEffectEvent } from 'react'
import type { Config, Connection } from '../../../shared/connections'
import { useRegistration } from '../webmcp/register'
import { browserRegistry, registerGroup } from '../webmcp/registry'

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
  const management = useRegistration((s) => s.management)
  useEffect(() => () => useRegistration.setState({ management: false, connections: 'off' }), [])
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) return
    return registerGroup(
      registry,
      async (signal) => {
        const { connectionTools } = await import('./connection-actions')
        return connectionTools(current, signal, management)
      },
      (ok) => useRegistration.setState({ connections: ok ? 'ready' : 'failed' })
    )
  }, [management])
}
