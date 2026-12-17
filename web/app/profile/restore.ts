import { usePreferences } from '../store'
import { useReader } from '../rss/state'
import { clearNotices } from '../notice'
import { loadProfile, useProfile } from './state'
import { key } from './local'
import { BackupError, contents, revision, type Library, type Revision } from './backup'
import { saveVersion, type Damaged } from './versions'

export function capture(exportedAt?: string) {
  const { ready, prefs, failed } = useProfile.getState()
  if (
    failed ||
    !ready ||
    !usePreferences.persist?.hasHydrated() ||
    !useReader.persist?.hasHydrated()
  ) {
    throw new BackupError('Local data is not ready. Check browser storage and reload.')
  }
  const { saved, snapshots, pins, view, stacked, infinite } = usePreferences.getState()
  const r = useReader.getState()
  return revision(
    {
      settings: prefs,
      resources: saved,
      snapshots,
      pins,
      view,
      stacked,
      infinite,
      reader: {
        saved: r.saved,
        read: r.read,
        readAt: r.readAt,
        savedViews: r.savedViews,
        view: r.view,
        infinite: r.infinite
      }
    },
    exportedAt
  )
}

type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
// Web Storage only guarantees single-key writes. Free space first, and undo
// successful writes in reverse order before publishing any changes to React.
export function replaceStored(storage: StoragePort, values: Record<string, string>) {
  const writes = Object.entries(values)
    .map(([name, value]) => {
      const old = storage.getItem(name)
      return { name, value, old, growth: value.length - (old?.length ?? 0) }
    })
    .filter((w) => w.old !== w.value)
    .sort((a, b) => a.growth - b.growth)
  const written: typeof writes = []
  try {
    for (const w of writes) {
      storage.setItem(w.name, w.value)
      written.push(w)
      if (storage.getItem(w.name) !== w.value) throw Error()
    }
  } catch {
    let failed = false
    for (const { name, old } of written.reverse()) {
      try {
        if (old === null) storage.removeItem(name)
        else storage.setItem(name, old)
        if (storage.getItem(name) !== old) failed = true
      } catch {
        failed = true
      }
    }
    if (failed)
      throw new BackupError(
        'Rollback incomplete. Recover the previous library from Local versions.'
      )
    throw new BackupError('Import failed. Your library is unchanged. Check available storage.')
  }
}

export type Before = { file: Revision | Damaged; raw: string }
function currentRaw() {
  try {
    return Object.fromEntries(
      [key, 'cs-resources', 'cs-resources-rss', 'csbuddy-discover-v1'].map((name) => [
        name,
        localStorage.getItem(name)
      ])
    )
  } catch {
    throw new BackupError('Browser storage is unavailable. Nothing was replaced.')
  }
}
export function prepare(): Before {
  const raw = currentRaw()
  let file: Revision | Damaged
  try {
    file = capture()
  } catch {
    if (!Object.values(raw).some((v) => v !== null))
      throw new BackupError('Local storage is not ready. Reload and try again.')
    file = { format: 'csbuddy-damaged', raw, exportedAt: new Date().toISOString() }
  }
  return { file, raw: JSON.stringify(raw) }
}

export async function restore(data: Library, before: Before) {
  const preview = before.file
  const expected = revision(data, preview.exportedAt)
  const { settings, resources, reader, ...options } = contents(expected)
  const catalogStore = usePreferences.persist.getOptions()
  const readerStore = useReader.persist.getOptions()
  function check() {
    if (
      JSON.stringify(currentRaw()) !== before.raw ||
      (preview.format !== 'csbuddy-damaged' &&
        capture(preview.exportedAt).checksum !== preview.checksum)
    )
      throw new BackupError('Your library changed since preview. Choose the file again.')
  }
  check()
  try {
    await saveVersion(preview, 'Before import')
  } catch {
    throw new BackupError(
      'Could not save a recovery copy. Check browser storage. Nothing was replaced.'
    )
  }
  check()
  replaceStored(localStorage, {
    [key]: JSON.stringify(settings),
    [catalogStore.name!]: JSON.stringify({
      state: { saved: resources, ...options },
      version: catalogStore.version ?? 0
    }),
    [readerStore.name!]: JSON.stringify({ state: reader, version: readerStore.version ?? 0 })
  })
  clearNotices()
  loadProfile()
  await usePreferences.persist.rehydrate()
  await useReader.persist.rehydrate()
  if (capture(preview.exportedAt).checksum !== expected.checksum)
    throw new BackupError(
      'Could not verify the restored library. Check Local versions before retrying.'
    )
}
