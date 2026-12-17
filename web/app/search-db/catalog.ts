import { validFacets, resourceQuery, queryParts } from '../../../shared/resource-facets'
import type { Database } from 'bun:sqlite'
import { indexedPage, pageRows } from './windows'
import {
  hasCatalogOrder,
  catalogOrder,
  currentCatalogOrder
} from '../../../shared/runtime/catalog-order'
import { catalogOrderId } from '../catalog'
import { sourceRuns, sourcePage } from '../../../shared/source-runs'
import { normalize, suggestName, suggestTechnology, limitQuery } from '../../../shared/search'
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
  if (!suggest && params.get('mode') === 'ranking')
    return json({ version: currentCatalogOrder(catalogOrderId) ?? null })
  const start = performance.now()
  const latest = !suggest && params.get('rank') === 'latest'
  const rank = suggest ? null : latest ? currentCatalogOrder(catalogOrderId) : params.get('rank')
  if (rank && !/^[a-f0-9]{64}$/.test(rank)) return invalid()
  const base = suggest ? '/' : (params.get('collection') ?? '/')
  const term = params.get('q')?.trim() ?? ''
  const sort = suggest ? '0' : (params.get('sort') ?? '0')
  const price = suggest ? 'all' : (params.get('price') ?? 'all')
  const tags = params.getAll('tag')
  if (tags.length > 16 || tags.some((tag) => !validFacets.has(tag))) return invalid()
  const requested = Number(params.get('page') ?? 1)
  if (
    (suggest && !term) ||
    limitQuery(term) !== term ||
    !Number.isSafeInteger(requested) ||
    requested < 1 ||
    !['0', '1', '2'].includes(sort) ||
    !(price === 'all' || prices.some((p) => p === price))
  )
    return invalid()
  const db = await catalogDatabase()
  if (!suggest && params.has('pick')) return selected<Entry>(db, params.get('pick')!)
  const mode = params.get('mode')
  if (!suggest && mode === 'facets') {
    const tags = db
      .query<{ tag: string }, [string]>(
        'SELECT DISTINCT t.tag FROM item_tags t JOIN membership m ON t.id=m.id WHERE m.base=?'
      )
      .all(base)
    return json(tags.map(({ tag }) => tag))
  }
  function respond(data: unknown, cache = 'bypass') {
    const response = json(data)
    response.headers.set(
      'Server-Timing',
      'catalog;dur=' + (performance.now() - start).toFixed(2) + ', order;desc="' + cache + '"'
    )
    if (latest) response.headers.set('X-Catalog-Rank', rank ?? 'editorial')
    return response
  }
  if (
    !suggest &&
    !term &&
    !tags.length &&
    base === '/' &&
    price === 'all' &&
    sort === '0' &&
    (!mode || mode === 'stacked') &&
    process.env.CSBUDDY_ORDER_INDEX !== '0'
  ) {
    if (rank && !hasCatalogOrder(catalogOrderId, rank, base)) return invalid(409)
    try {
      const page = indexedPage(db, rank ?? 'editorial', requested, mode === 'stacked', () => {
        const order = rank ? catalogOrder(catalogOrderId, rank, base) : undefined
        if (rank && !order) throw Error('Expired order')
        return queryCatalog(db, '', base, price, sort, 1, false, true, false, order)!.keys!
      })
      return respond(page.result, page.hit ? 'hit' : 'miss')
    } catch {
      // Recheck publication expiry and use the ordinary query if indexing failed.
    }
  }
  const ranking = rank ? catalogOrder(catalogOrderId, rank, base) : undefined
  if (rank && ranking === undefined) return invalid(409)
  const result = queryCatalog(
    db,
    term,
    base,
    price,
    sort,
    requested,
    suggest,
    !suggest && ['keys', 'runs'].includes(params.get('mode') ?? ''),
    !suggest && params.get('mode') === 'stacked',
    ranking,
    tags
  )
  if (!result) return invalid(404)
  if (result.keys && params.get('mode') === 'runs')
    return respond(sourceRuns(result.keys.map(([, url]) => String(url))))
  return respond(result.keys ?? (suggest ? result.rows : result))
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
  stacked = false,
  ranking?: string,
  tags: string[] = []
) {
  const collection = db
    .query<{ total: number }, [string]>('SELECT total FROM collections WHERE base=?')
    .get(base)
  if (!collection) return
  const intent = resourceQuery(term)
  const words = normalize(intent.text).split(' ')
  const costs = /^https?:\/\//i.test(term) ? [] : words.filter((w) => prices.some((p) => p === w))
  const text = costs.length ? words.filter((w) => !costs.includes(w)).join(' ') : intent.text
  const filters: string[] = [base]
  let from = ' FROM membership m JOIN items i ON i.id=m.id'
  if (text) from += ' JOIN terms ON terms.rowid=i.id'
  from += ' WHERE m.base=?'
  if (text) {
    from += ' AND terms MATCH ?'
    filters.push(expression(text, true))
  }
  for (const cost of [price, ...new Set(costs)])
    if (cost !== 'all') {
      from += ' AND i.price=?'
      filters.push(cost)
    }
  for (const tag of new Set([...tags, ...intent.constraints])) {
    from += ' AND i.id IN (SELECT id FROM item_tags WHERE tag=?)'
    filters.push(tag)
  }
  const live = ranking !== undefined && sort === '0'
  const prefix = live
    ? 'WITH ranked AS MATERIALIZED (SELECT i.id,k.key AS position FROM json_each(?) k JOIN items i ON i.url=k.value) '
    : ''
  const orderedFrom = live
    ? from.replace(' WHERE m.base=?', ' LEFT JOIN ranked r ON r.id=i.id WHERE m.base=?')
    : from
  const position = live ? 'COALESCE(r.position,m.position),m.position' : 'm.position'
  const orderedArgs = live ? [ranking, ...filters] : [...filters]
  let order = ' ORDER BY ' + position
  if (sort !== '0')
    order = ' ORDER BY i.nameOrder ' + (sort === '1' ? 'ASC' : 'DESC') + ',m.position'
  else if (text) {
    const phrase = normalize(text)
    order = ' ORDER BY (i.url=?) DESC,(i.compact=?) DESC,'
    orderedArgs.push(term, phrase.replaceAll(' ', ''))
    // Prefer complete words from the title and topic over incidental prefixes
    // or body matches. Keep partial matches available after the direct hits.
    const tokens = [...new Set(phrase.split(' '))]
    if (tokens.length > 1 && !/^https?:\/\//i.test(term)) {
      order += ' (i.id IN (SELECT rowid FROM terms WHERE terms MATCH ?)) DESC,'
      orderedArgs.push('{title subject}:(' + tokens.map((t) => '"' + t + '"').join(' AND ') + ')')
    }
    order += ' bm25(terms,12,4,1,8),' + position
  }
  // Grouped pages already need every ordered key to find source boundaries.
  // Fetch payloads only for that window, without ranking or matching the rows again.
  const keys =
    keysOnly || stacked
      ? (db.query(prefix + 'SELECT i.id,i.url' + orderedFrom + order).values(...orderedArgs) as [
          number,
          string
        ][])
      : undefined
  const total =
    keys?.length ??
    (suggest || (!term && !tags.length && price === 'all')
      ? collection.total
      : db.query<{ n: number }, string[]>('SELECT count(*) AS n' + from).get(...filters)!.n)
  const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)))
  if (keysOnly) return { keys, rows: [] as Entry[], total, page }
  const window = keys
    ? sourcePage(
        keys.map(([, url]) => url),
        requested,
        pageSize
      )
    : undefined
  const rows =
    keys && window
      ? pageRows(db, keys.slice(window.start, window.end))
      : db
          .query<{ payload: string }, (string | number)[]>(
            prefix + 'SELECT i.payload' + orderedFrom + order + ' LIMIT ? OFFSET ?'
          )
          .all(...orderedArgs, suggest ? 5 : pageSize, (page - 1) * pageSize)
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
    suggestion =
      suggestTechnology(term) ??
      suggestName(
        candidates.map(({ name, compact }) => ({ row: { name }, compact })),
        term
      )
  }
  if (!total && term.includes(' ') && !/^https?:/i.test(term)) {
    const parts = queryParts(term)
    const correction = parts.map((word) => suggestTechnology(word) ?? word)
    if (correction.some((word, i) => word !== parts[i])) suggestion = correction.join(' ')
    else if (intent.constraints.length || costs.length) suggestion = undefined
  }
  return {
    rows,
    total,
    page: window?.page ?? page,
    slots: window?.slots,
    pageCount: window?.pageCount,
    stacks: window?.stacks,
    suggestion
  }
}
