'use client'
import { lazy, Suspense, useLayoutEffect, useState } from 'react'
import { Command } from 'lucide-react'
import { readOption } from './device'
import { enabled } from './features'
import type { Scope } from './results'

export type Launch = { scope: Scope; query: string; target?: HTMLElement; random?: boolean }
const loadFinder = () => import('./panel')
const Finder = lazy(loadFinder)
export function prepareFinder() {
  if (enabled('search')) void loadFinder().catch(() => {})
}
export const randomKey = () => readOption('random-key', 'j')
export function openFinder(options: Partial<Launch> = {}) {
  window.dispatchEvent(new CustomEvent('csbuddy:find', { detail: options }))
}
export function FinderButton() {
  return enabled('search') ? (
    <button
      type="button"
      aria-label="Advanced search and commands"
      aria-keyshortcuts="Control+k Meta+k"
      title="Search across everything and run commands (Ctrl / ⌘ K)"
      onFocus={prepareFinder}
      onPointerEnter={prepareFinder}
      onClick={() => openFinder()}
      className="shrink-0 size-10 rounded-[9px] border border-solid border-(--slate-6) bg-(--slate-2) hover:bg-(--mint-3) hover:border-(--mint-7) text-(--mint-11)"
    >
      <Command aria-hidden="true" />
    </button>
  ) : null
}

// Start may still be hydrating its local library when the first shortcut
// arrives. Accept that request immediately and load the panel in parallel.
let mount: ((launch: Launch) => void) | undefined
let pending: Launch | undefined
function listen() {
  function setLaunch(next: Launch) {
    if (mount) mount(next)
    else {
      pending = next
      prepareFinder()
    }
  }
  function show(opts: Partial<Launch>) {
    const search = document.querySelector<HTMLInputElement>(
      '.header-search .search input[type=search]'
    )
    const scope =
      location.pathname === '/rss'
        ? new URLSearchParams(location.search).get('view') === 'saved'
          ? 'Library'
          : 'Articles'
        : location.pathname === '/profile' ||
            location.pathname === '/saved' ||
            new URLSearchParams(location.search).has('saved')
          ? 'Library'
          : location.pathname.startsWith('/resources')
            ? 'Resources'
            : 'All'
    const target =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    setLaunch({ scope, query: search?.value ?? '', target, ...opts })
  }
  function open(event: Event) {
    show((event as CustomEvent).detail)
  }
  function key(e: KeyboardEvent) {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.repeat ||
      e.shiftKey ||
      document.querySelector(
        '[role=dialog],[role=alertdialog],[role=listbox]:not(#quick-results),details.post-controls[open]'
      )
    )
      return
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (enabled('search')) show({})
      else document.querySelector<HTMLInputElement>('.header-search .search input')?.focus()
      return
    }
    if (
      !enabled('random') ||
      e.metaKey ||
      e.ctrlKey ||
      !e.altKey ||
      (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))
    )
      return
    const pick = randomKey()
    if (
      pick &&
      pick !== 'off' &&
      (e.code === 'Key' + pick.toUpperCase() || e.key.toLowerCase() === pick)
    ) {
      e.preventDefault()
      show({ random: true, query: '' })
    }
  }
  window.addEventListener('csbuddy:find', open)
  document.addEventListener('keydown', key)
  return () => {
    window.removeEventListener('csbuddy:find', open)
    document.removeEventListener('keydown', key)
  }
}
let unbind = typeof window !== 'undefined' && location.pathname === '/start' ? listen() : undefined
export function Launcher() {
  const [launch, setLaunch] = useState<Launch>()
  useLayoutEffect(() => {
    mount = setLaunch
    unbind ??= listen()
    if (pending) {
      setLaunch(pending)
      pending = undefined
    }
    return () => {
      unbind?.()
      unbind = undefined
      mount = undefined
    }
  }, [])
  return launch ? (
    <Suspense
      fallback={
        <span role="status" className="fixed top-4 right-4 z-40 rounded-lg bg-(--slate-4) p-3">
          Opening search…
        </span>
      }
    >
      <Finder launch={launch} close={() => setLaunch(undefined)} />
    </Suspense>
  ) : null
}
