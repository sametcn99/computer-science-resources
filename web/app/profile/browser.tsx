'use client'
import { useEffect, useState } from 'react'
import { usePreferences } from '../store'
import { useReader } from '../rss/state'
import { useProfile } from './state'

let installing: Promise<boolean> | undefined
export function prepareOfflineReader() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return Promise.resolve(false)
  installing ??= navigator.serviceWorker
    .register('/library-worker.js', { scope: '/profile' })
    .then((reg) => {
      if (reg.active) return true
      const worker = reg.installing ?? reg.waiting
      if (!worker) return false
      return new Promise<boolean>((resolve) => {
        const check = () => {
          if (worker.state === 'activated' || worker.state === 'redundant') {
            resolve(worker.state === 'activated')
            worker.removeEventListener('statechange', check)
          }
        }
        worker.addEventListener('statechange', check)
        check()
      })
    })
    .catch(() => false)
  return installing
}
export function OfflineStatus() {
  const [ready, setReady] = useState<boolean>()
  useEffect(() => {
    void prepareOfflineReader().then(setReady)
  }, [])
  return (
    <p className="hint">
      {ready === undefined
        ? 'Preparing offline reader…'
        : ready
          ? 'Open /profile offline for your queue, saved titles, available summaries and notes. Original sites require a connection.'
          : 'Offline reader unavailable. Check browser storage and service worker permissions.'}
    </p>
  )
}
export const shortcuts = [
  ['Ctrl / ⌘ + K', 'Search and run commands'],
  ['Alt + ↓ / ↑', 'Focus the next or previous result'],
  ['Alt + S', 'Save or remove the focused result'],
  ['Alt + O', 'Organize the focused result'],
  ['Alt + M', 'Toggle read status on an RSS result']
]
export function useBrowserTools() {
  const saved = usePreferences((s) => s.saved.length > 0)
  const posts = useReader((s) => s.saved.length > 0)
  const queued = useProfile((s) => s.prefs.queue.length > 0)
  useEffect(() => {
    if (saved || posts || queued || location.pathname === '/profile') void prepareOfflineReader()
  }, [saved, posts, queued])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        e.isComposing ||
        document.querySelector('[role=dialog],[role=listbox],details.post-controls[open]') ||
        (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      const result = '.results .source-stack details:not([open]) > summary, .results .card'
      const current = document.activeElement?.closest<HTMLElement>(result)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const cards = [...document.querySelectorAll<HTMLElement>(result)].filter(
          (card) =>
            card.offsetWidth && (card.tagName === 'SUMMARY' || !card.closest('details:not([open])'))
        )
        if (!cards.length) return
        const i = current ? cards.indexOf(current) : -1
        const next =
          i < 0
            ? e.key === 'ArrowDown'
              ? 0
              : cards.length - 1
            : i + (e.key === 'ArrowDown' ? 1 : -1)
        const target = cards[next]
        const link =
          target?.tagName === 'SUMMARY'
            ? target
            : target?.querySelector<HTMLAnchorElement>('h2 a, h3 a, a[href]')
        if (link) {
          e.preventDefault()
          link.focus({ preventScroll: true })
          link.scrollIntoView({ block: 'center' })
        }
        return
      }
      const action = new Map([
        ['s', '.bookmark'],
        ['m', '.rss-toggle'],
        ['o', '.organize']
      ]).get(e.key.toLowerCase())
      const button = action && current?.querySelector<HTMLButtonElement>(action)
      if (button && !e.repeat) {
        e.preventDefault()
        button.click()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
}
