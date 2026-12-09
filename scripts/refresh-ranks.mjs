import { readCatalog } from '../data/catalog.ts'
// Vercel refreshes this small, server-only snapshot. Offline builds use the committed copy.
import { writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'

const categories = readCatalog()
const hosts = new Set(
  categories.flatMap((c) =>
    c.subcategories.flatMap((t) =>
      t.resources.map((r) => new URL(r.url).hostname.replace(/^www\./, ''))
    )
  )
)
async function download(path) {
  const response = await fetch('https://tranco-list.eu/' + path, {
    signal: AbortSignal.timeout(20000)
  })
  if (!response.ok) throw new Error('Tranco returned ' + response.status)
  return response
}
try {
  const id = (await (await download('top-1m-id')).text()).trim()
  if (!/^[A-Z0-9]+$/.test(id)) throw new Error('Invalid list ID')
  const response = await download('download/' + id + '/1000000')
  const ranks = {}
  let last = 0
  for await (const line of createInterface({
    input: Readable.fromWeb(response.body),
    crlfDelay: Infinity
  })) {
    const [rank, host] = line.split(',')
    last = Number(rank)
    if (hosts.has(host)) ranks[host] = last
  }
  if (last !== 1000000 || !Object.keys(ranks).length) throw new Error('Incomplete list')
  await writeFile(
    new URL('../data/tranco.json', import.meta.url),
    JSON.stringify({ id, ranks }, null, 2) + '\n'
  )
  console.log('Tranco ' + id + ': ' + Object.keys(ranks).length + ' catalog hosts ranked.')
} catch (error) {
  console.warn('Keeping the existing Tranco snapshot.', error.message)
}
