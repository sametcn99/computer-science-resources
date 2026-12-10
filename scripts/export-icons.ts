import {
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
  renameSync,
  statSync
} from 'node:fs'
import { metadataPath, openMetadata } from '../data/metadata'

export function exportIcons(path = metadataPath, dir = 'public/favicons', retainMs = 0) {
  if (!existsSync(path)) return
  const db = openMetadata(path)
  try {
    mkdirSync(dir, { recursive: true })
    const obsolete = new Set(readdirSync(dir).filter((f) => /^[0-9a-f]{20}\.webp$/.test(f)))
    for (const { id, webp } of db
      .query<{ id: string; webp: Uint8Array }, []>('SELECT id,webp FROM images')
      .all()) {
      if (Bun.SHA256.hash(webp, 'hex').slice(0, 20) !== id) throw Error('Corrupt favicon ' + id)
      const file = id + '.webp'
      if (!obsolete.delete(file)) {
        const path = dir + '/' + file
        writeFileSync(path + '.tmp', webp)
        renameSync(path + '.tmp', path)
      }
    }
    for (const file of obsolete) {
      const path = dir + '/' + file
      if (!retainMs || Date.now() - statSync(path).mtimeMs > retainMs) unlinkSync(path)
    }
  } finally {
    db.close()
  }
}
