import type { Database } from 'bun:sqlite'
import { runtime } from '../../../data/runtime'
import { current } from '../publication'
import { expression, invalid, json } from '../../search-db/common'
import { pageSize } from '../../shared'
import { maxQuery } from '../../search'

export function GET(request: Request) {
  const db = runtime()
  const params = new URL(request.url).searchParams
  return db ? db.transaction(() => search(params, db))() : search(params)
}
function search(params: URLSearchParams, db?: Database) {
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
  const publication = current(db)
  if (mode === 'initial') return json(publication)
  const version = params.get('version') ?? publication.version
  if (version !== publication.version && version !== publication.previous) return invalid(409)
  if (!db || !publication.count) {
    if (mode === 'sources') return json({ version, sources: [] })
    if (mode === 'keys') return json([])
    return json({ version, rows: [], total: 0, next: null })
  }
  const slot = db
    .query<{ slot: number }, [string]>('SELECT slot FROM publications WHERE version=?')
    .get(version)?.slot
  if (!slot) return invalid(409)
  if (mode === 'sources')
    return json({
      version,
      sources: JSON.parse(
        db
          .query<{ facets: string }, [number]>('SELECT facets FROM publications WHERE slot=?')
          .get(slot)!.facets
      )
    })
  if (params.has('pick')) {
    const ids = params.get('pick')!.split(',').map(Number)
    if (ids.length > pageSize || ids.some((id) => !Number.isSafeInteger(id) || id < 1))
      return invalid()
    const rows = db
      .query<{ payload: string }, [string, number]>(
        'SELECT a.payload FROM json_each(?) k JOIN positions i ON i.id=k.value JOIN articles a ON a.id=i.article WHERE i.slot=? ORDER BY k.key'
      )
      .all(JSON.stringify(ids), slot)
    return json({ rows: rows.map((row) => JSON.parse(row.payload)) })
  }
  const column = sort === 'old' ? 'i.oldest' : 'i.id'
  // Drive selective searches from the FTS index, never scan the page order for a rare term.
  const positions = term
    ? ' FROM terms CROSS JOIN positions i ON i.article=terms.rowid'
    : ' FROM positions i'
  const join = ' JOIN articles a ON a.id=i.article'
  let filter = ' WHERE i.slot=?'
  const args: (number | string)[] = [slot]
  if (term) {
    filter += ' AND terms MATCH ?'
    args.push(expression(term))
  }
  if (source) {
    filter += ' AND a.source=?'
    args.push(source)
  }
  if (topic) {
    filter += ' AND a.topic=?'
    args.push(topic)
  }
  const from = positions + join + filter
  if (mode === 'keys')
    return json(db.query('SELECT i.id,a.url' + from + ' ORDER BY ' + column).values(...args))
  const total =
    !term && !source && !topic && version === publication.version
      ? publication.count
      : db
          .query<{ n: number }, (string | number)[]>(
            'SELECT count(*) as n' + positions + (source || topic ? join : '') + filter
          )
          .get(...args)!.n
  // Sort only integer keys before loading the page's payloads for broad queries.
  const page =
    'SELECT i.article,' +
    column +
    ' AS position' +
    positions +
    (source || topic ? join : '') +
    filter +
    ' AND ' +
    column +
    '>? ORDER BY ' +
    column +
    ' LIMIT ?'
  const batch = db
    .query<{ payload: string; position: number }, (number | string)[]>(
      'SELECT a.payload,p.position FROM (' +
        page +
        ') p CROSS JOIN articles a ON a.id=p.article ORDER BY p.position'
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
