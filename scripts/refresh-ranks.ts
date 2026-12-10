import { readCatalog } from '../data/catalog'
const categories = await readCatalog()
const hosts = new Set(
  categories.flatMap((c) =>
    c.subcategories.flatMap((t) =>
      t.resources.map((r) => new URL(r.url).hostname.replace(/^www\./, ''))
    )
  )
)
async function download(path: string) {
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
  if (!response.body) throw new Error('Missing Tranco response body')
  const ranks: Record<string, number> = {}
  let last = 0
  let pending = ''
  function readLine(line: string) {
    const [rank, host] = line.trimEnd().split(',')
    last = Number(rank)
    if (hosts.has(host)) ranks[host] = last
  }
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const lines = (pending + chunk).split('\n')
    pending = lines.pop() ?? ''
    for (const line of lines) readLine(line)
  }
  if (pending) readLine(pending)
  if (last !== 1000000 || !Object.keys(ranks).length) throw new Error('Incomplete list')
  await Bun.write(
    new URL('../data/tranco.json', import.meta.url),
    JSON.stringify({ id, ranks }, null, 2) + '\n'
  )
  console.log('Tranco ' + id + ': ' + Object.keys(ranks).length + ' catalog hosts ranked.')
} catch (error) {
  console.warn(
    'Keeping the existing Tranco snapshot.',
    error instanceof Error ? error.message : error
  )
}
