import { openMetadata, saveRanks } from '../data/metadata'
import { readCatalog } from '../data/catalog'
export async function refreshRanks(signal?: AbortSignal) {
  const db = openMetadata()
  try {
    if (signal && db.query('SELECT 1 FROM tranco WHERE checked>?').get(Date.now() - 86400000))
      return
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
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
          : AbortSignal.timeout(20000)
      })
      if (!response.ok) throw new Error('Tranco returned ' + response.status)
      return response
    }
    try {
      const id = (await (await download('top-1m-id')).text()).trim()
      if (!/^[A-Z0-9]+$/.test(id)) throw new Error('Invalid list ID')
      if (signal && db.query('SELECT 1 FROM tranco WHERE id=?').get(id)) {
        db.run('UPDATE tranco SET checked=?', [Date.now()])
        return
      }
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
      saveRanks(db, id, ranks)
      console.log('Tranco ' + id + ': ' + Object.keys(ranks).length + ' catalog hosts ranked.')
    } catch (error) {
      console.warn(
        'Tranco unavailable. Using cached ranks or catalog order.',
        error instanceof Error ? error.message : error
      )
    }
  } finally {
    db.close()
  }
}
if (import.meta.main) await refreshRanks()
