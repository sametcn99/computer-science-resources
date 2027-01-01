import { Component, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
export const box =
  'min-w-0 rounded-2xl border border-solid border-(--slate-6) bg-(--slate-2) p-[clamp(16px,2vw,24px)]'
export const heading = 'flex items-center gap-2.5 font-semibold text-[17px] tracking-tight'
export const small =
  'gap-2 min-h-10 px-2 text-sm rounded-lg text-(--soft) hover:text-(--mint-11) hover:bg-(--slate-3) disabled:opacity-50'
export const chip =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-solid border-(--slate-6) px-3 min-h-9 text-[13px] font-medium text-(--soft) hover:bg-(--slate-4) hover:text-(--mint-11) aria-pressed:text-(--mint-11) aria-pressed:bg-(--mint-3) aria-pressed:border-(--mint-7) disabled:opacity-50'
export const action =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-(--mint-9) text-[#07271f] hover:bg-(--mint-10) min-h-10 px-4 font-semibold text-sm disabled:opacity-50'
export const muted = 'text-[13px] leading-relaxed text-(--soft)'
export const field =
  'block w-full min-w-0 min-h-10 px-3 py-2 bg-(--slate-1) border border-solid border-(--slate-7) rounded-lg text-base text-(--slate-12)'
export const line = 'group flex-1 min-w-0 gap-3 rounded-lg py-3 hover:text-(--mint-11)'
export const label = 'block text-xs font-normal text-(--soft) mt-1 truncate'
export const title = 'line-clamp-2 font-medium wrap-anywhere leading-snug'
export const items = 'list-none m-0 p-0 mt-2 [&>li+li]:[border-top:1px_solid_var(--line)]'
export const dt = (time: number | string) =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export function Collapse({
  open,
  toggle,
  name
}: {
  open: boolean
  toggle: () => void
  name: string
}) {
  return (
    <button
      type="button"
      aria-label={(open ? 'Collapse ' : 'Expand ') + name}
      aria-expanded={open}
      onClick={toggle}
      className="absolute right-2 top-2 size-9 rounded-lg text-(--soft) hover:bg-(--slate-5) min-[701px]:hidden!"
    >
      <ChevronDown className={open ? 'rotate-180' : ''} />
    </button>
  )
}
export class Boundary extends Component<
  { children: ReactNode; name: string },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className={box}>
        <h2 className={heading}>{this.props.name}</h2>
        <p className={muted}>This section could not load.</p>
        <button type="button" className={small} onClick={() => this.setState({ failed: false })}>
          Try again
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
