import { Check } from 'lucide-react'
import { usePreferences } from './store'

function Switch({
  label,
  checked,
  onChange
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      className="scroll-mode"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb">
          <Check />
        </span>
      </span>
      {label}
    </button>
  )
}

export function BrowsingSwitches({
  infinite,
  setInfinite
}: {
  infinite: boolean
  setInfinite: (value: boolean) => void
}) {
  const { stacked, setStacked } = usePreferences()
  return (
    <>
      <Switch label="Infinite scroll" checked={infinite} onChange={setInfinite} />
      <Switch label="Stack by source" checked={stacked} onChange={setStacked} />
    </>
  )
}
