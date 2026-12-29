import { redistribute } from '../../../shared/rss/posts'
import { z } from 'zod'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { oldReader, reader, resources, snapshot, post } from './store-schema'
import { migrateLibrary, migrateSaved } from './moves'
import { link, profileFields, settings, legacyFields, v4Fields } from './local'

export const maxBytes = 20_000_000
export const version = 5
export class BackupError extends Error {}

// Keep the old reader contract separate. Missing history in v2 means preserve.
export const backup = z.object({
  version: z.literal(2),
  settings,
  ...resources,
  reader: oldReader.partial({ read: true })
})
export const bookmarks = z.object({
  version: z.literal(1),
  resources: z.array(link).max(10000),
  posts: z.array(post.strip()).max(5000)
})
function distinct(items: unknown[]) {
  return new Set(items).size === items.length
}
const v3Body = z.strictObject({
  ...resources,
  snapshots: z.record(link, snapshot),
  reader: oldReader,
  settings: z.strictObject(legacyFields)
})
const v4Body = z.strictObject({
  ...resources,
  snapshots: z.record(link, snapshot),
  reader,
  settings: z.strictObject(v4Fields)
})
const library = z
  .strictObject({
    ...resources,
    snapshots: z.record(link, snapshot),
    reader,
    settings: z.strictObject(profileFields)
  })
  .refine((b) => {
    const read = new Set(b.reader.read)
    const saved = new Set(b.resources)
    const snapshots = Object.entries(b.snapshots)
    return (
      saved.size === b.resources.length &&
      snapshots.length <= 150 &&
      snapshots.every(([url, s]) => s.row.url === url && saved.has(url)) &&
      distinct(b.pins.map((p) => p.href)) &&
      distinct(b.reader.read) &&
      Object.keys(b.reader.readAt).every((url) => read.has(url)) &&
      [b.settings.compared, b.settings.custom, b.settings.recent].every((rows) =>
        distinct(rows.map((r) => r.url))
      ) &&
      distinct(b.reader.saved.map((p) => p.url)) &&
      distinct(b.reader.savedViews.map((v) => v.id)) &&
      distinct(b.settings.collections.map((c) => c.name)) &&
      b.settings.collections.every((c) => c.name.trim() && distinct(c.urls)) &&
      Object.values(b.settings).every((v) => !Array.isArray(v) || distinct(v))
    )
  })
export type Library = z.infer<typeof library>
const envelope = z.strictObject({
  format: z.literal('csbuddy-library'),
  version: z.literal(version),
  exportedAt: z.iso.datetime(),
  checksum: z.string().regex(/^[a-f0-9]{64}$/)
})
export type Revision = Library & z.infer<typeof envelope>
const encoder = new TextEncoder()
function digest(value: unknown) {
  // Preserve array order, but tolerate pretty-printing and reordered JSON keys.
  const json = JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]])
        )
      : v
  )
  return bytesToHex(sha256(encoder.encode(json)))
}
export function revision(data: Library, exportedAt = new Date().toISOString()): Revision {
  const payload: Omit<Revision, 'checksum'> = {
    format: 'csbuddy-library',
    version,
    exportedAt,
    ...library.parse(data)
  }
  const file = { ...payload, checksum: digest(payload) }
  if (encoder.encode(JSON.stringify(file)).length > maxBytes)
    throw new BackupError('Backup exceeds 20 MB.')
  return file
}
export function contents({ format, version, exportedAt, checksum, ...data }: Revision) {
  return data
}
export type OldRevision =
  | (z.infer<typeof v3Body> & Omit<z.infer<typeof envelope>, 'version'> & { version: 3 })
  | (z.infer<typeof v4Body> & Omit<z.infer<typeof envelope>, 'version'> & { version: 4 })
// Check the original schema and checksum before resolving any dated catalog URLs.
export function readBackup(raw: string, current?: Library) {
  const checked = decodeBackup(raw, current)
  if (checked.version < version && current) checked.data.settings.queue = current.settings.queue
  return { ...checked, data: library.parse(migrateLibrary(checked.data)) }
}

function decodeBackup(raw: string, current?: Library) {
  if (encoder.encode(raw).length > maxBytes) throw new BackupError('Backup exceeds 20 MB.')
  const value = JSON.parse(raw)
  switch (value?.version) {
    case 1: {
      if (!current)
        throw new BackupError(
          'Local data is unreadable. Recovery requires a complete v3, v4 or v5 backup.'
        )
      const legacy = bookmarks.parse(value)
      const posts = new Map(current.reader.saved.map((p) => [p.url, p]))
      for (const p of legacy.posts) if (!posts.has(p.url)) posts.set(p.url, p)
      return {
        version: 1 as const,
        data: library.parse({
          ...current,
          resources: [...new Set([...current.resources, ...migrateSaved(legacy.resources)])],
          reader: { ...current.reader, saved: [...posts.values()] }
        })
      }
    }
    case 2: {
      if (!current)
        throw new BackupError(
          'Local data is unreadable. Recovery requires a complete v3, v4 or v5 backup.'
        )
      const { version, ...old } = backup.parse(value)
      if (!distinct(old.resources)) throw new BackupError('Duplicate favorite in backup.')
      const saved = new Set(migrateSaved(old.resources))
      const snapshots = Object.fromEntries(
        Object.entries(current.snapshots).filter(([url]) => saved.has(url))
      )
      const data = library.parse({
        ...old,
        resources: [...saved],
        snapshots,
        reader: {
          ...old.reader,
          read: old.reader.read ?? current.reader.read,
          readAt: old.reader.read ? {} : current.reader.readAt
        }
      })
      return { version, data, keptHistory: !old.reader.read }
    }
    case 3: {
      const { format, version, exportedAt, checksum, ...body } = value
      envelope.extend({ version: z.literal(3) }).parse({ format, version, exportedAt, checksum })
      const old = v3Body.parse(body)
      // Validate the original bytes semantically before supplying defaults for v4.
      if (digest({ format, version, exportedAt, ...old }) !== checksum)
        throw new BackupError('Checksum mismatch. This file has changed or is damaged.')
      const data = library.parse({
        ...old,
        settings: settings.parse(old.settings),
        reader: { ...old.reader, readAt: {} }
      })
      return { version: 3 as const, data, exportedAt: String(exportedAt) }
    }
    case 4: {
      const { format, version, exportedAt, checksum, ...body } = value
      const meta = envelope
        .extend({ version: z.literal(4) })
        .parse({ format, version, exportedAt, checksum })
      const old = v4Body.parse(body)
      if (digest({ format, version, exportedAt, ...old }) !== meta.checksum)
        throw new BackupError('Checksum mismatch. This file has changed or is damaged.')
      const data = library.parse({ ...old, settings: { ...old.settings, queue: [] } })
      return { version: meta.version, data, exportedAt: meta.exportedAt }
    }
    case version: {
      const { format, version, exportedAt, checksum, ...body } = value
      const meta = envelope.parse({ format, version, exportedAt, checksum })
      const data = library.parse(body)
      if (digest({ format, version, exportedAt, ...data }) !== meta.checksum)
        throw new BackupError('Checksum mismatch. This file has changed or is damaged.')
      return { version: meta.version, data, exportedAt: meta.exportedAt }
    }
    default:
      throw new BackupError('Unsupported backup version. Choose a CSBuddy v1–v5 file.')
  }
}

// A local snapshot may predate the reader's excerpt policy. Preserve its original
// checksum in IndexedDB and hash the permitted copy separately for the download.
export function downloadable(file: Revision | OldRevision) {
  // Validate even an ordinary IndexedDB copy before offering it as a backup.
  const { data } = readBackup(JSON.stringify(file))
  if (!data.reader.saved.some((p) => p.webOnly && !p.kind)) return file
  return revision(
    { ...data, reader: { ...data.reader, saved: data.reader.saved.map(redistribute) } },
    file.exportedAt
  )
}
