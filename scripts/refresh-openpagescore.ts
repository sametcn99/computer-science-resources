import { rename } from 'node:fs/promises'
import { fetchAuthority } from '../worker/metadata/openpagescore'
import { readCatalog } from '../data/catalog'
import { registeredDomain } from '../shared/domains'
import { sourceHost } from '../shared/source-runs'

const catalog = await readCatalog()
const domains = [
  ...new Set(
    catalog.flatMap((category) =>
      category.subcategories.flatMap((topic) =>
        topic.resources.map(({ url }) => registeredDomain(sourceHost(url)))
      )
    )
  )
].sort()
const { release, scores } = await fetchAuthority(domains)
const path = 'data/openpagescore.json'
const temp = path + '.tmp'
await Bun.write(temp, JSON.stringify({ release, scores }, null, 2) + '\n')
await rename(temp, path)
console.log('OpenPageScore', release, Object.keys(scores).length + '/' + domains.length, 'domains')
