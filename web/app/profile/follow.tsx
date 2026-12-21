'use client'
import { feature } from '../metrics/client'
import { Check, UserPlus } from 'lucide-react'
import { useProfile, change } from './state'
import { notify } from '../notice'
import { toggle } from './local'

export function Follow({
  url,
  name,
  compact = false
}: {
  url: string
  name: string
  compact?: boolean
}) {
  const active = useProfile((s) => s.prefs.follows.includes(url))
  const ready = useProfile((s) => s.ready)
  const label = (active ? 'Unfollow ' : 'Follow ') + name
  function update() {
    const prefs = useProfile.getState().prefs
    if (!change({ ...prefs, follows: toggle(prefs.follows, url) })) return
    if (active)
      notify('Unfollowed ' + name, () => {
        const current = useProfile.getState().prefs
        if (!current.follows.includes(url))
          change({ ...current, follows: [...current.follows, url] })
      })
    else {
      feature('follow')
      notify('Following ' + name, 'success')
    }
  }
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!ready}
      title={label}
      aria-pressed={active}
      onClick={update}
      className={
        'follow-publisher relative z-1 inline-flex items-center justify-center gap-1.5 shrink-0 text-xs font-medium rounded-lg text-(--soft) hover:text-(--accent) hover:bg-(--slate-3) aria-pressed:text-(--accent) ' +
        (compact ? 'size-8' : 'min-h-9 px-3 border border-solid border-(--line)')
      }
    >
      {active ? <Check aria-hidden="true" size={16} /> : <UserPlus aria-hidden="true" size={16} />}
      {!compact && (active ? 'Following' : 'Follow')}
    </button>
  )
}
