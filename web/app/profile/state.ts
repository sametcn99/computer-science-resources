'use client'
import { migrateProfile } from './moves'
import { create } from 'zustand'
import { notify } from '../notice'
import { initial, key, settings, type Settings } from './local'

export const useProfile = create<{ prefs: Settings; ready: boolean; failed: boolean }>(() => ({
  prefs: initial,
  ready: false,
  failed: false
}))

export function loadProfile() {
  try {
    const raw = localStorage.getItem(key) ?? localStorage.getItem('csbuddy-discover-v1')
    const prefs = raw !== null ? migrateProfile(settings.parse(JSON.parse(raw))) : initial
    useProfile.setState({ prefs, ready: true, failed: false })
  } catch {
    useProfile.setState({ ready: true, failed: true })
    notify('Could not open local profile. Check browser storage.', 'error')
  }
}

export function change(next: Settings) {
  const current = useProfile.getState()
  if (!current.ready || current.failed) {
    notify('Open Profile → Import & export to recover your local data.', 'error')
    return false
  }
  try {
    const members = new Set(next.collections.flatMap((c) => c.urls))
    const items = Object.fromEntries(Object.entries(next.items).filter(([url]) => members.has(url)))
    const value = settings.parse({ ...next, items })
    localStorage.setItem(key, JSON.stringify(value))
    useProfile.setState({ prefs: value, ready: true, failed: false })
    return true
  } catch {
    notify('Could not save profile. Check browser storage.', 'error')
    return false
  }
}
