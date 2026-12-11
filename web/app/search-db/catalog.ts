import type { Database } from 'bun:sqlite'
import { sourceRuns, sourcePage } from '../../../shared/source-runs'
import { normalize, suggestName, maxQuery } from '../../../shared/search'
import { pageSize, prices, type Entry } from '../shared'
import { database, expression, invalid, json, selected } from './common'

let connection: Promise<Database> | undefined
async function open() {
  const file = (process.env.CSBUDDY_CATALOG_DIR ?? '.search') + '/resources.sqlite'
  if (process.env.NODE_ENV === 'production') return database(file, true)
  return (await import('./build')).buildCatalog()
}

export async function catalogPage(request: Request, suggest = false) {
  const params = new URL(request.url).searchParams
  const base = suggest ? '/' : (params.get('collection') ?? '/')
  const term = params.get('q')?.trim() ?? ''
  const sort = suggest ? '0' : (params.get('sort') ?? '0')
  const price = suggest ? 'all' : (params.get('price') ?? 'all')
  const requested = Number(params.get('page') ?? 1)
  if (
    (suggest && !term) ||
    term.length > maxQuery ||
    !Number.isSafeInteger(requested) ||
    requested < 1 ||
    !['0', '1', '2'].includes(sort) ||
    !(price === 'all' || prices.some((p) => p === price))
  )
    return invalid()
  const db = await catalogDatabase()
  if (!suggest && params.has('pick')) return selected<Entry>(db, params.get('pick')!)
  const result = queryCatalog(
    db,
    term,
    base,
    price,
    sort,
    requested,
    suggest,
    !suggest && ['keys', 'runs'].includes(params.get('mode') ?? ''),
    !suggest && params.get('mode') === 'stacked'
  )
  if (!result) return invalid(404)
  if (result.keys && params.get('mode') === 'runs')
    return json(sourceRuns(result.keys.map(([, url]) => String(url))))
  return json(result.keys ?? (suggest ? result.rows : result))
}

export function catalogDatabase() {
  connection ??= open()
  return connection
}

export function queryCatalog(
  db: Database,
  term: string,
  base = '/',
  price = 'all',
  sort = '0',
  requested = 1,
  suggest = false,
  keysOnly = false,
  stacked = false
) {
  const collection = db
    .query<{ total: number }, [string]>('SELECT total FROM collections WHERE base=?')
    .get(base)
  if (!collection) return
  const words = normalize(term).split(' ')
  const costs = /^https?:\/\//i.test(term) ? [] : words.filter((w) => prices.some((p) => p === w))
  const text = costs.length ? words.filter((w) => !costs.includes(w)).join(' ') : term
  const args: string[] = [base]
  let from = ' FROM membership m JOIN items i ON i.id=m.id'
  if (text) from += ' JOIN terms ON terms.rowid=i.id'
  from += ' WHERE m.base=?'
  if (text) {
    from += ' AND terms MATCH ?'
    args.push(expression(text, true))
  }
  for (const cost of [price, ...new Set(costs)])
    if (cost !== 'all') {
      from += ' AND i.price=?'
      args.push(cost)
    }
  const total =
    suggest || (!term && price === 'all')
      ? collection.total
      : db.query<{ n: number }, string[]>('SELECT count(*) AS n' + from).get(...args)!.n
  const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)))
  let order = ' ORDER BY m.position'
  if (sort !== '0')
    order = ' ORDER BY i.nameOrder ' + (sort === '1' ? 'ASC' : 'DESC') + ',m.position'
  else if (text) {
    order = ' ORDER BY (i.url=?) DESC,(i.compact=?) DESC, bm25(terms,12,4,1,8),m.position'
    args.push(term, normalize(text).replaceAll(' ', ''))
  }
  if (keysOnly)
    return {
      keys: db.query('SELECT i.id,i.url' + from + order).values(...args),
      rows: [] as Entry[],
      total,
      page
    }
  const window = stacked
    ? sourcePage(
        db
          .query<{ url: string }, string[]>('SELECT i.url' + from + order)
          .all(...args)
          .map((row) => row.url),
        requested,
        pageSize
      )
    : undefined
  const rows = db
    .query<{ payload: string }, (string | number)[]>(
      'SELECT i.payload' + from + order + ' LIMIT ? OFFSET ?'
    )
    .all(
      ...args,
      window ? window.end - window.start : suggest ? 5 : pageSize,
      window?.start ?? (page - 1) * pageSize
    )
    .map((item) => JSON.parse(item.payload) as Entry)
  let suggestion: string | undefined
  const length = normalize(term).replaceAll(' ', '').length
  if (!total && length >= 4 && length <= 64) {
    const candidates = db
      .query<{ compact: string; name: string }, [string, string, string, number, number]>(
        `SELECT compact,json_extract(payload,'$.name') as name FROM membership m JOIN items i ON i.id=m.id
      WHERE base=? AND (?='all' OR price=?) AND length(compact) BETWEEN ? AND ? ORDER BY m.position`
      )
      .all(base, price, price, length - 1, length + 1)
    suggestion = suggestName(
      candidates.map(({ name, compact }) => ({ row: { name }, compact })),
      term
    )
  }
  return { rows, total, page: window?.page ?? page, slots: window?.slots, suggestion }
}
