import type { Revision, OldRevision } from './backup'

export const keepVersions = 5
export type Damaged = {
  format: 'csbuddy-damaged'
  exportedAt: string
  raw: Record<string, string | null>
}
export type StoredFile = Revision | OldRevision | Damaged
export type LocalVersion = {
  id: number
  reason: 'Export' | 'Before import' | 'Manual'
  file: StoredFile
}

// Keep recovery copies outside the smaller localStorage quota used by the live stores.
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('csbuddy-library', 1)
    req.onupgradeneeded = () =>
      req.result.createObjectStore('versions', { keyPath: 'id', autoIncrement: true })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('versions', mode)
      tx.onabort = () => reject(tx.error)
      const result = run(tx.objectStore('versions'))
      tx.oncomplete = () => resolve(result.result)
    })
  } finally {
    db.close()
  }
}

export async function listVersions(): Promise<LocalVersion[]> {
  return (await transaction('readonly', (store) => store.getAll())).reverse()
}
export function deleteVersion(id: number) {
  return transaction('readwrite', (store) => store.delete(id))
}
export function saveVersion(file: StoredFile, reason: LocalVersion['reason']) {
  return transaction('readwrite', (store) => {
    const add = store.add({ reason, file })
    const keys = store.getAllKeys()
    keys.onsuccess = () => {
      for (const key of keys.result.slice(0, -keepVersions)) store.delete(key)
    }
    return add
  })
}
