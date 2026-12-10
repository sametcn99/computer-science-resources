import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { metadataPath, openMetadata } from '../data/metadata'

export function exportIcons(path = metadataPath, dir = 'public/favicons') {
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
      if (!obsolete.delete(file)) writeFileSync(dir + '/' + file, webp)
    }
    for (const file of obsolete) unlinkSync(dir + '/' + file)
  } finally {
    db.close()
  }
}
