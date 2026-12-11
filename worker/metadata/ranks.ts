import { publicFetch } from '../download'
import { saveRanks } from './store'
import { openRuntime } from '../runtime'
import type { Database } from 'bun:sqlite'
import { sites } from '../catalog'
import { registeredDomain } from '../../shared/domains'
export async function refreshRanks(db: Database, signal?: AbortSignal, includeDomains = false) {
  const hosts = new Set(
    (await sites()).map((row) => new URL(row.url).hostname.replace(/^www\./, ''))
  )
  if (includeDomains) for (const host of [...hosts]) hosts.add(registeredDomain(host))
  async function* download(path: string, limit: number) {
    const timeout = AbortSignal.timeout(20000)
    const response = await publicFetch(
      new URL('https://tranco-list.eu/' + path),
      signal ? AbortSignal.any([signal, timeout]) : timeout,
      'ranks'
    )
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel()
      throw Error('Tranco returned ' + response.status)
    }
    const decoder = new TextDecoder()
    for await (const chunk of response.body) {
      limit -= chunk.byteLength
      if (limit < 0) throw Error('Large Tranco response')
      yield decoder.decode(chunk, { stream: true })
    }
    yield decoder.decode()
  }
  try {
    let value = ''
    for await (const chunk of download('top-1m-id', 128)) value += chunk
    const id = value.trim()
    if (!/^[A-Z0-9]+$/.test(id)) throw new Error('Invalid list ID')
    if (signal && !includeDomains && db.query('SELECT 1 FROM tranco WHERE id=?').get(id)) {
      db.run('UPDATE tranco SET checked=?', [Date.now()])
      return true
    }
    const ranks: Record<string, number> = {}
    let last = 0
    let pending = ''
    function readLine(line: string) {
      if (line.length > 512) throw Error('Large Tranco row')
      const [rank, host] = line.trimEnd().split(',')
      if (Number(rank) !== last + 1 || last >= 1000000) throw Error('Invalid Tranco rank')
      last++
      if (hosts.has(host)) ranks[host] = last
    }
    for await (const chunk of download('download/' + id + '/1000000', 64 * 1024 * 1024)) {
      const lines = (pending + chunk).split('\n')
      pending = lines.pop() ?? ''
      if (pending.length > 512) throw Error('Large Tranco row')
      for (const line of lines) readLine(line)
    }
    if (pending) readLine(pending)
    if (last !== 1000000 || !Object.keys(ranks).length) throw new Error('Incomplete list')
    saveRanks(db, id, ranks)
    console.log('Tranco ' + id + ': ' + Object.keys(ranks).length + ' catalog hosts ranked.')
    return true
  } catch (error) {
    console.warn(
      'Tranco unavailable. Using cached ranks or catalog order.',
      error instanceof Error ? error.message : error
    )
  }
}
if (import.meta.main) {
  const db = openRuntime()
  try {
    const snapshot = Bun.argv.includes('--snapshot')
    if (await refreshRanks(db, undefined, snapshot)) {
      if (snapshot) {
        const { id } = db.query<{ id: string }, []>('SELECT id FROM tranco').get()!
        const rows = db
          .query<{ host: string; rank: number }, []>('SELECT host,rank FROM ranks ORDER BY rank')
          .all()
        await Bun.write(
          'data/tranco.json',
          JSON.stringify(
            { id, ranks: Object.fromEntries(rows.map(({ host, rank }) => [host, rank])) },
            null,
            2
          ) + '\n'
        )
      }
    } else process.exitCode = 1
  } finally {
    db.close()
  }
}
