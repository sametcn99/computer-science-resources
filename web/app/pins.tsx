import { usePreferences } from './store'
import { SiteLink } from './navigation'

export function Pin({ label }: { label: string }) {
  const { pins } = usePreferences()
  const url = new URL(location.href)
  for (const key of [...url.searchParams.keys()])
    if (!['q', 'price', 'sort', 'page', 'tag'].includes(key)) url.searchParams.delete(key)
  const href = url.pathname + url.search
  const pinned = pins.some((pin) => pin.href === href)
  return (
    <button
      type="button"
      className="min-h-8 text-xs text-(--accent)"
      aria-pressed={pinned}
      onClick={() => {
        const rest = pins.filter((pin) => pin.href !== href)
        usePreferences.setState({ pins: pinned ? rest : [{ href, label }, ...rest].slice(0, 3) })
      }}
      title="Keep up to three public searches or topics on this browser"
    >
      {pinned ? 'Unpin' : 'Pin for later'}
    </button>
  )
}

export function Pins({ close, inline = false }: { close: () => void; inline?: boolean }) {
  const pins = usePreferences((state) => state.pins)
  if (!pins.length) return null
  return (
    <div
      className={
        inline
          ? 'rounded-lg bg-(--slate-3) p-3 mb-3 text-sm'
          : 'absolute top-full inset-x-0 z-5 bg-(--slate-2) border border-(--line) p-3 rounded-lg shadow-lg text-sm'
      }
    >
      <p className="text-xs">Pinned on this browser</p>
      {pins.map((pin) => (
        <div key={pin.href} className="flex gap-2 items-center justify-between">
          <SiteLink
            className="min-h-9 wrap-anywhere text-(--accent)"
            href={pin.href}
            beforeNavigate={close}
          >
            Resume {pin.label}
          </SiteLink>
          <button
            type="button"
            aria-label={'Forget ' + pin.label}
            onClick={() =>
              usePreferences.setState({ pins: pins.filter((item) => item.href !== pin.href) })
            }
          >
            ×
          </button>
        </div>
      ))}
      <button type="button" onClick={() => usePreferences.setState({ pins: [] })}>
        Clear pins
      </button>
    </div>
  )
}
