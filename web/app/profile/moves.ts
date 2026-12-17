import moves from '../../../data/resource-moves.json'
import type { Library } from './backup'
import type { Reference, Settings } from './local'

// Exact catalog moves only. A redirect observed on the network is not a migration.
const moved = new Map(moves.map((row) => [row.previous, row]))
export const currentResource = (url: string) => moved.get(url)?.current ?? url
const unique = (values: string[]) => [...new Set(values)]
export const migrateSaved = (urls: string[]) => unique(urls.map(currentResource))

export function migrateSnapshots(snapshots: Library['snapshots']) {
  const result = { ...snapshots }
  for (const [url, value] of Object.entries(snapshots)) {
    const move = moved.get(url)
    if (!move) continue
    delete result[url]
    const { current: address, toSlug } = move
    if (result[address] && result[address].at >= value.at) continue
    const row = { ...value.row, url: address, slug: toSlug }
    if (row.canonicalSlug) row.canonicalSlug = toSlug
    result[address] = { ...value, row }
  }
  return result
}

function reference<T extends Reference>(item: T): T {
  const move = item.kind === 'resource' && moved.get(item.url)
  return move ? { ...item, url: move.current, slug: move.toSlug } : item
}
function references<T extends Reference>(items: T[]) {
  const seen = new Set<string>()
  return items.map(reference).filter((item) => {
    if (seen.has(item.url)) return false
    seen.add(item.url)
    return true
  })
}
function bylines(values: string[]) {
  return unique(
    values.map((value) => {
      const separator = value.lastIndexOf(' · ')
      if (separator === -1) return value
      return value.slice(0, separator + 3) + currentResource(value.slice(separator + 3))
    })
  )
}

export function migrateProfile(prefs: Settings): Settings {
  const items = { ...prefs.items }
  const notes = { ...prefs.notes }
  const snoozed = { ...prefs.snoozed }
  const personal = new Set(prefs.custom.map((item) => item.url))
  for (const item of Object.values(items)) if (item.kind !== 'resource') personal.add(item.url)
  for (const { previous, current: address } of moves) {
    if (snoozed[previous] !== undefined) {
      snoozed[address] = Math.max(snoozed[previous], snoozed[address] ?? 0)
      delete snoozed[previous]
    }
    if (personal.has(previous)) continue
    if (items[previous]) {
      items[address] ??= reference(items[previous])
      delete items[previous]
    }
    // Both notes remain editable in Profile when a user already annotated both URLs.
    if (notes[previous] && !notes[address]) {
      notes[address] = notes[previous]
      delete notes[previous]
    }
  }
  return {
    ...prefs,
    items,
    notes,
    snoozed,
    follows: migrateSaved(prefs.follows),
    muted: migrateSaved(prefs.muted),
    bylines: bylines(prefs.bylines),
    quietBylines: bylines(prefs.quietBylines),
    collections: prefs.collections.map((c) => ({
      ...c,
      urls: unique(c.urls.map((url) => (personal.has(url) ? url : currentResource(url))))
    })),
    compared: references(prefs.compared),
    recent: references(prefs.recent)
  }
}

export function migrateReader<
  T extends {
    saved: { source: { url: string } }[]
    savedViews: { filters: { sources: string[] } }[]
  }
>(reader: T): T {
  return {
    ...reader,
    saved: reader.saved.map((post) => ({
      ...post,
      source: { ...post.source, url: currentResource(post.source.url) }
    })),
    savedViews: reader.savedViews.map((view) => ({
      ...view,
      filters: { ...view.filters, sources: migrateSaved(view.filters.sources) }
    }))
  }
}

export function migrateLibrary(data: Library): Library {
  return {
    ...data,
    resources: migrateSaved(data.resources),
    snapshots: migrateSnapshots(data.snapshots),
    settings: migrateProfile(data.settings),
    reader: migrateReader(data.reader)
  }
}
