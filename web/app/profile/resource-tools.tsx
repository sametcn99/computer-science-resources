'use client'
import { remember, track } from '../start/activity'
import { pin, privateOn } from '../start/preferences'
import { useDeviceOption } from '../discovery/device'
import { feature } from '../metrics/client'
import { useEffect, useRef } from 'react'
import { ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import type { Entry } from '../shared'
import { useProfile, change } from './state'
import { Organize, reference } from './organize'
import { reportLink } from '../issue-links'
import { notify } from '../notice'

export function ResourceTools({ row, labels }: { row: Entry; labels: string[] }) {
  const hide = useDeviceOption('hide-personal', '0', '1') === '1'
  const ready = useProfile((s) => s.ready && !s.failed)
  const visited = useRef('')
  const compared = useProfile((s) => s.prefs.compared)
  const active = compared.some((r) => r.url === row.url)
  useEffect(() => {
    if (!ready || visited.current === row.url) return
    visited.current = row.url
    const { prefs } = useProfile.getState()
    if (privateOn()) {
      remember({ kind: 'resource', name: row.name, url: row.url })
      track('topics', [row.subtopic ?? row.topic])
    }
    if (!prefs.remember || hide) return
    const recent = [
      { ...reference(row, labels), at: Date.now() },
      ...prefs.recent.filter((r) => r.url !== row.url)
    ].slice(0, 50)
    change({ ...prefs, recent })
  }, [row, ready, labels, hide])
  const item = reference(row, labels)
  return (
    <div className="flex items-center flex-wrap gap-2 mt-4">
      <Organize item={item} label />
      {ready && !hide && privateOn() && (
        <button
          type="button"
          className="text-[13px] px-3 min-h-9 text-(--soft) rounded-lg border border-solid border-(--line) hover:text-(--accent)"
          onClick={() => notify(pin({ name: row.name, url: row.url }))}
        >
          Pin to Start
        </button>
      )}
      <button
        type="button"
        className="inline-flex items-center h-9 px-3 gap-2 rounded-lg text-[13px] border border-solid border-(--line) text-(--soft) aria-pressed:text-(--accent) hover:bg-(--slate-4)"
        disabled={!ready}
        aria-pressed={active}
        onClick={() => {
          if (!active && compared.length >= 4) {
            notify('Compare up to four resources. Remove one to add another.', 'warning')
            return
          }
          if (
            change({
              ...useProfile.getState().prefs,
              compared: active
                ? compared.filter((r) => r.url !== item.url)
                : [...compared, { ...item, kind: 'resource' }]
            }) &&
            !active
          )
            feature('compare')
        }}
      >
        <ArrowLeftRight size={15} />
        {active ? 'In comparison' : 'Compare'}
      </button>
      {!!compared.length && (
        <a href="/profile#compare" className="text-[13px] text-(--accent) hover:underline px-1 h-9">
          View comparison ({compared.length})
        </a>
      )}
      <a
        className="text-[12px] text-(--soft) ml-auto gap-1 hover:underline min-h-9"
        target="_blank"
        rel="noreferrer"
        href={reportLink(item.slug!)}
      >
        Report broken link <ArrowUpRight size={14} />
      </a>
    </div>
  )
}
