import { statSync } from 'node:fs'
import { readMetadata } from '../data/metadata'

export const publicMetadata = process.env.METADATA_PUBLIC_DIR ?? '.cache/public'
let snapshot: ReturnType<typeof readMetadata> | undefined
let revision: string | undefined
let nextCheck = 0

// The worker atomically replaces this file after publishing all referenced icons.
export function liveMetadata() {
  if (Date.now() >= nextCheck) {
    nextCheck = Date.now() + 5000
    const path = publicMetadata + '/current.sqlite'
    const file = statSync(/* turbopackIgnore: true */ path, { throwIfNoEntry: false })
    const version = file && file.ino + ':' + file.mtimeMs
    if (version && version !== revision) {
      snapshot = readMetadata(path)
      revision = version
    }
  }
  return snapshot
}
