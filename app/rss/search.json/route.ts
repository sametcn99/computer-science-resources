import type { Database } from 'bun:sqlite'
import { current, directory } from '../publication'
import { database, expression, invalid, json, selected } from '../../search-db/common'
import { pageSize } from '../../shared'
import { maxQuery } from '../../search'
import type { Post } from '../posts'

const opened = new Map<string, Database>()
function index(version: string) {
  const cached = opened.get(version)
  if (cached) return cached
  const db = database(directory + '/' + version + '/search.sqlite', true)
  opened.set(version, db)
  if (opened.size > 2) {
    const key = opened.keys().next().value!
    opened.get(key)!.close()
    opened.delete(key)
  }
  return db
}
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const term = params.get('q')?.trim() ?? ''
  const source = params.get('source') ?? ''
  const topic = params.get('topic') ?? ''
  const sort = params.get('sort') ?? 'new'
  const after = Number(params.get('after') ?? 0)
  const mode = params.get('mode') ?? 'page'
  if (
    !Number.isSafeInteger(after) ||
    after < 0 ||
    term.length > maxQuery ||
    source.length > 2048 ||
    topic.length > 256 ||
    !['old', 'new'].includes(sort) ||
    !['page', 'keys', 'sources', 'initial'].includes(mode)
  )
    return invalid()
  const publication = await current()
  if (mode === 'initial') return json(publication)
  const version = params.get('version') ?? publication.version
  if (version !== publication.version && version !== publication.previous) return invalid(409)
  if (!publication.count) {
    if (mode === 'sources') return json({ version, sources: [] })
    if (mode === 'keys') return json([])
    return json({ version, rows: [], total: 0, next: null })
  }
  let db: Database
  try {
    db = index(version)
  } catch (error) {
    if (version !== publication.version) return invalid(409)
    throw error
  }
  if (mode === 'sources')
    return json({
      version,
      sources: db.query('SELECT url,name FROM sources ORDER BY name COLLATE NOCASE').values()
    })
  if (params.has('pick')) return selected<Post>(db, params.get('pick')!)
  const column = sort === 'old' ? 'i.oldest' : 'i.id'
  let from = ' FROM items i' + (term ? ' JOIN terms ON terms.rowid=i.id' : '') + ' WHERE 1=1'
  const args: string[] = []
  if (term) {
    from += ' AND terms MATCH ?'
    args.push(expression(term))
  }
  if (source) {
    from += ' AND i.source=?'
    args.push(source)
  }
  if (topic) {
    from += ' AND i.topic=?'
    args.push(topic)
  }
  if (mode === 'keys')
    return json(db.query('SELECT i.id,i.url' + from + ' ORDER BY ' + column).values(...args))
  const total = db.query<{ n: number }, string[]>('SELECT count(*) as n' + from).get(...args)!.n
  const batch = db
    .query<{ payload: string; position: number }, (number | string)[]>(
      'SELECT i.payload,' +
        column +
        ' as position' +
        from +
        ' AND ' +
        column +
        '>? ORDER BY ' +
        column +
        ' LIMIT ?'
    )
    .all(...args, after, pageSize + 1)
  const more = batch.length > pageSize
  if (more) batch.pop()
  return json({
    version,
    total,
    rows: batch.map((row) => JSON.parse(row.payload)),
    next: more ? batch.at(-1)!.position : null
  })
}
