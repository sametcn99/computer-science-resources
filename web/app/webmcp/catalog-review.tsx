import { lazy, Suspense, useEffect, useEffectEvent, useState, useRef } from 'react'
import { usePathname } from 'next/navigation'
import type { Proposal, Scope } from './catalog-tools'
import { browserRegistry, registerGroup } from './registry'
import { useRegistration } from './register'

const Review = lazy(() => import('./review'))
export function CatalogReview({ collection, price }: Scope) {
  const reviewing = useRef(false)
  const path = usePathname()
  const [proposal, setProposal] = useState<Proposal>()
  const scope = useEffectEvent(() => ({
    collection: collection === '/resources' ? '/' : collection,
    price,
    slug: path?.startsWith('/resource/') ? path.split('/')[2] : undefined
  }))
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) return
    const stop = registerGroup(
      registry,
      async (signal) => {
        const { catalogTools } = await import('./catalog-tools')
        return catalogTools(signal, scope, (draft) => {
          if (reviewing.current) return false
          reviewing.current = true
          setProposal(draft)
          return true
        })
      },
      (ok) => useRegistration.setState({ local: ok ? 'archive' : 'failed' })
    )
    return () => {
      stop()
      useRegistration.setState({ local: 'off' })
    }
  }, [])
  return proposal ? (
    <Suspense fallback={null}>
      <Review
        proposal={proposal}
        close={() => {
          reviewing.current = false
          setProposal(undefined)
        }}
      />
    </Suspense>
  ) : null
}
