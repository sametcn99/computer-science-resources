import { runRSS } from './refresh-rss'
import { runMetadata } from './metadata-worker'

await Promise.all([runRSS(), runMetadata()])
