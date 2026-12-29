import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { usePreferences } from './store'

export function Switch({
  label,
  checked,
  onChange,
  description
}: {
  description?: string
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const control = (
    <button
      type="button"
      className="scroll-mode min-h-[36px] p-[4px_11px_4px_7px] gap-[8px] [border:1px_solid_var(--slate-6)] rounded-[999px]
        [background:var(--slate-2)] text-(--soft) text-[13px] font-[550] whitespace-nowrap
        aria-checked:[background:var(--mint-2)] aria-checked:border-(--mint-6) aria-checked:text-(--mint-12)
        [&[aria-checked=true]_svg]:opacity-[1] [@media(hover:_hover)]:[&:hover]:border-(--slate-9)
        [@media(hover:_hover)]:[&[aria-checked=true]:hover]:border-(--mint-9)
        motion-safe:[transition:background-color_160ms,border-color_160ms]"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span
        className="switch-track flex items-center w-[31px] h-[18px] px-[3px] rounded-[999px] [background:var(--slate-6)]
          [box-shadow:inset_0_0_0_1px_var(--slate-8)] [.scroll-mode[aria-checked=true]_&]:[background:var(--mint-6)]
          [.scroll-mode[aria-checked=true]_&]:[box-shadow:inset_0_0_0_1px_var(--mint-8)]
          motion-safe:[transition:background-color_160ms,border-color_160ms]"
        aria-hidden="true"
      >
        <span
          className="switch-thumb grid place-items-center rounded-[50%] [background:var(--slate-11)] size-[12px] [&_svg]:stroke-3
            [&_svg]:text-(--slate-1) [&_svg]:opacity-[0] [&_svg]:size-[9px]
            [.scroll-mode[aria-checked=true]_&]:transform-[translateX(13px)]
            [.scroll-mode[aria-checked=true]_&]:[background:var(--accent)]
            motion-safe:[transition:transform_160ms_ease-out,background-color_160ms]"
        >
          <Check />
        </span>
      </span>
      {label}
    </button>
  )
  return description ? (
    <div className="grid justify-items-start gap-1">
      {control}
      <p className="px-1 text-xs text-(--soft)">{description}</p>
    </div>
  ) : (
    control
  )
}

export function BrowsingSwitches({
  infinite,
  showStack = true,
  descriptions = false,
  setInfinite,
  children
}: {
  children?: ReactNode
  infinite: boolean
  showStack?: boolean
  descriptions?: boolean
  setInfinite: (value: boolean) => void
}) {
  const { stacked, setStacked } = usePreferences()
  if (descriptions)
    return (
      <div className="grid gap-3">
        {showStack && (
          <Switch
            label="Stack by source"
            checked={stacked}
            onChange={setStacked}
            description="Group consecutive posts from the same publisher."
          />
        )}
        <Switch
          label="Infinite scroll"
          checked={infinite}
          onChange={setInfinite}
          description="Load more articles as you scroll."
        />
      </div>
    )
  return (
    <div
      className="flex flex-wrap items-center gap-2 @max-[780px]:[&_.scroll-mode]:px-1.5 @max-[780px]:[&_.scroll-mode]:gap-1.5
              @max-[340px]:[&_.scroll-mode]:text-xs @max-[340px]:[&_.switch-track]:w-[18px] @max-[340px]:[&_.switch-thumb]:transform-none!"
    >
      <Switch label="Infinite scroll" checked={infinite} onChange={setInfinite} />
      {showStack && <Switch label="Stack by source" checked={stacked} onChange={setStacked} />}
      {children}
    </div>
  )
}
