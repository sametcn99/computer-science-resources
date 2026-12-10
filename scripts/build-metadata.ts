import { refreshSites } from './refresh-sites'
import { refreshRanks } from './refresh-ranks'
import { openMetadata } from '../data/metadata'

const seconds = Number(Bun.env.CSBUDDY_METADATA_SECONDS ?? 30)
if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86400)
  throw Error('CSBUDDY_METADATA_SECONDS must be an integer from 0 to 86400')
openMetadata().close()
if (seconds) {
  const signal = AbortSignal.timeout(seconds * 1000)
  await Promise.all([refreshSites(signal), refreshRanks(signal)])
}
