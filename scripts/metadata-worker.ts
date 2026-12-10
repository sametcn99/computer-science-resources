import { copyFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { metadataPath, openMetadata } from '../data/metadata'
import { exportIcons } from './export-icons'
import { refreshRanks } from './refresh-ranks'
import { refreshSites } from './refresh-sites'

export function publishMetadata(path: string, root: string) {
  mkdirSync(root, { recursive: true })
  exportIcons(path, root + '/icons', 86400000)
  // Both writers have closed their connections. Readers only see complete SQLite snapshots.
  copyFileSync(path, root + '/current.tmp')
  renameSync(root + '/current.tmp', root + '/current.sqlite')
}

export async function runMetadata() {
  const root = Bun.env.METADATA_PUBLIC_DIR ?? '.cache/public'
  const concurrency = Number(Bun.env.METADATA_CONCURRENCY ?? 6)
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
    throw Error('Invalid METADATA_CONCURRENCY (1–16)')
  openMetadata().close()
  const watch = Bun.argv.includes('--watch')
  let first = true
  do {
    const signal = AbortSignal.timeout(30000)
    const [sites, ranks] = await Promise.all([
      refreshSites(signal, concurrency),
      refreshRanks(signal)
    ])
    if (first || sites || ranks || !existsSync(root + '/current.sqlite')) {
      publishMetadata(metadataPath, root)
      const db = openMetadata()
      console.log(
        'Published metadata',
        db
          .query(
            'SELECT count(*) AS checked,count(preview) AS previews,(SELECT count(*) FROM images) AS images,(SELECT count(*) FROM ranks) AS ranks FROM previews'
          )
          .get()
      )
      db.close()
      first = false
    }
    await Bun.write(root + '/heartbeat', String(Date.now()))
    if (watch) await Bun.sleep(sites ? 30000 : 300000)
  } while (watch)
}
