import { platformTopics } from '../../../shared/rss/posts'
import { redistribute } from '../../../shared/rss/rights'
import { ranked } from './ranked'
import type { Database } from 'bun:sqlite'
import { runtime, schemaVersion } from '../../../shared/runtime/database'
import { current } from '../../../shared/rss/publication'
import { expression, invalid, json } from '../search-db/common'
import { groupedLength } from '../../../shared/source-runs'
import { pageSize } from '../shared'
import { limitQuery } from '../../../shared/search'
import { maxFilterLength, maxSources, maxTopics } from './filters'

type TopicCount = { name: string; count: number; subtopics?: { name: string; count: number }[] }
const facets = new Map<
  string,
  { sources: [string, string][]; topics: TopicCount[]; platforms: TopicCount[] }
>()
export function publisherCount(version: string) {
  const cached = facets.get(version)
  if (cached) return cached.sources.length
  return (
    runtime()
      ?.query<{ count: number }, [string]>(
        'SELECT json_array_length(facets) AS count FROM publications WHERE version=?'
      )
      .get(version)?.count ?? 0
  )
}

export function searchFeed(
  params: URLSearchParams,
  limit = pageSize,
  reader = false,
  projection: 'full' | 'compact' = 'full'
) {
  const db = runtime()
  const run = () => search(params, limit, db, reader, projection === 'compact')
  return db ? db.transaction(run)() : run()
}
function search(
  params: URLSearchParams,
  limit: number,
  db?: Database,
  reader = false,
  compact = false
) {
  const decode = (payload: string) =>
    reader ? JSON.parse(payload) : redistribute(JSON.parse(payload))
  const term = params.get('q')?.trim() ?? ''
  const sources = params.getAll('source').filter(Boolean)
  const topics = params.getAll('topic').filter(Boolean)
  const since = params.get('since') ?? ''
  const sort = params.get('sort') ?? 'new'
  const after = Number(params.get('after') ?? 0)
  const stacked = params.get('stack') === '1'
  const mode = params.get('mode') ?? 'page'
  if (
    !Number.isSafeInteger(after) ||
    after < 0 ||
    limitQuery(term) !== term ||
    params.toString().length > maxFilterLength + 250 ||
    sources.length > maxSources ||
    sources.some((source) => source.length > 2048) ||
    topics.length > maxTopics ||
    topics.some((topic) => topic.length > 256) ||
    (since !== '' &&
      (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
        !Number.isFinite(Date.parse(since)))) ||
    !['old', 'new'].includes(sort) ||
    !['page', 'keys', 'sources', 'facets', 'initial'].includes(mode)
  )
    return invalid()
  const window = params.get('window')
  if (window !== null && !['7d', '24h'].includes(window)) return invalid()
  const publication = current(db)
  if (mode === 'initial')
    return json(
      reader ? publication : { ...publication, initial: publication.initial.map(redistribute) }
    )
  const version = params.get('version') ?? publication.version
  if (version !== publication.version && version !== publication.previous) return invalid(409)
  if (db && window && (mode === 'page' || mode === 'keys'))
    return ranked(
      db,
      window,
      version,
      mode,
      term,
      sources,
      topics,
      since,
      after,
      limit,
      stacked,
      reader
    )
  if (!db || !publication.count) {
    if (mode === 'facets')
      return json({
        version,
        sources: compact ? undefined : [],
        topics: [],
        platforms: platformTopics.map(({ name }) => ({ name, count: 0 }))
      })
    if (mode === 'sources') return json({ version, sources: [] })
    if (mode === 'keys') return json([])
    return json({ version, rows: [], total: 0, next: null })
  }
  const slot = db
    .query<{ slot: number }, [string]>('SELECT slot FROM publications WHERE version=?')
    .get(version)?.slot
  if (!slot) return invalid(409)
  if (mode === 'sources' || mode === 'facets') {
    let entry = facets.get(version)
    if (!entry) {
      const sources = JSON.parse(
        db
          .query<{ facets: string }, [number]>('SELECT facets FROM publications WHERE slot=?')
          .get(slot)!.facets
      )
      const topics: TopicCount[] = db
        .query<{ name: string; count: number }, [number]>(
          'SELECT a.topic AS name,count(*) AS count FROM positions i JOIN articles a ON a.id=i.article WHERE i.slot=? GROUP BY a.topic ORDER BY count DESC,a.topic'
        )
        .all(slot)
      const parents = new Map(topics.map((t) => [t.name, t]))
      for (const { topic, child: name, count } of db
        .query<{ topic: string; child: string; count: number }, [number]>(
          `SELECT a.topic,json_extract(a.payload,'$.source.subtopic') AS child,count(*) AS count
         FROM positions i JOIN articles a ON a.id=i.article WHERE i.slot=?
         GROUP BY a.topic,child HAVING child IS NOT NULL ORDER BY count(*) DESC,child`
        )
        .all(slot)) {
        const parent = parents.get(topic)!
        parent.subtopics ??= []
        parent.subtopics.push({ name, count })
      }
      // Platform counts overlap the primary topics. Keep their totals separate.
      const byPlatform = db.query<{ count: number }, [number, string]>(
        'SELECT count(*) AS count FROM positions i JOIN articles a ON a.id=i.article WHERE i.slot=? AND a.source GLOB ?'
      )
      const platforms = platformTopics.map(({ name, prefix }) => ({
        name,
        count: byPlatform.get(slot, prefix + '*')!.count
      }))
      entry = { sources, topics, platforms }
      if (facets.size >= 2) facets.delete(facets.keys().next().value!)
      facets.set(version, entry)
    }
    if (compact && mode === 'facets')
      return json({ version, topics: entry.topics, platforms: entry.platforms })
    return json(mode === 'sources' ? { version, sources: entry.sources } : { version, ...entry })
  }
  if (params.has('pick')) {
    const ids = params.get('pick')!.split(',').map(Number)
    if (ids.length > pageSize || ids.some((id) => !Number.isSafeInteger(id) || id < 1))
      return invalid()
    const rows = db
      .query<{ payload: string }, [string, number]>(
        'SELECT a.payload FROM json_each(?) k JOIN positions i ON i.id=k.value JOIN articles a ON a.id=i.article WHERE i.slot=? ORDER BY k.key'
      )
      .all(JSON.stringify(ids), slot)
    return json({ rows: rows.map((row) => decode(row.payload)) })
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
  if (sources.length) {
    filter += ' AND a.source IN (' + sources.map(() => '?').join(',') + ')'
    args.push(...sources)
  }
  if (topics.length) {
    const children = topics.filter((t) => t.includes(' / '))
    const clauses = ['a.topic IN (' + topics.map(() => '?').join(',') + ')']
    args.push(...topics)
    for (const { name, prefix } of platformTopics) {
      if (topics.includes(name)) {
        clauses.push('a.source GLOB ?')
        args.push(prefix + '*')
      }
    }
    if (children.length) {
      clauses.push(
        `(a.topic || ' / ' || json_extract(a.payload,'$.source.subtopic')) IN (${children.map(() => '?').join(',')})`
      )
      args.push(...children)
    }
    filter += ' AND (' + clauses.join(' OR ') + ')'
  }
  if (since) {
    filter += " AND json_extract(a.payload,'$.published') >= ?"
    args.push(since)
  }
  const scoped = sources.length || topics.length || since
  const from = positions + join + filter
  if (mode === 'keys' && params.get('stories') === '1' && reader) {
    if (schemaVersion(db) < 13) return invalid(503)
    // Membership is private to the reader presentation. Keep the standard keys
    // and ungrouped pagination contracts unchanged for external consumers.
    return json(
      db
        .query(
          "SELECT i.id,a.url,a.source,s.story,s.reason,json_extract(a.payload,'$.title'),json_extract(a.payload,'$.author'),d.expires" +
            positions +
            join +
            ' LEFT JOIN rss_story_members s ON s.slot=i.slot AND s.position=i.id LEFT JOIN discovery_dates d ON d.item=a.id' +
            filter +
            ' AND (d.expires IS NULL OR d.expires>?) ORDER BY ' +
            column
        )
        .values(...args, Date.now())
    )
  }
  if (mode === 'keys')
    return json(
      db
        .query('SELECT i.id,a.url' + (stacked ? ',a.source' : '') + from + ' ORDER BY ' + column)
        .values(...args)
    )
  const total =
    !term && !scoped && version === publication.version
      ? publication.count
      : db
          .query<{ n: number }, (string | number)[]>(
            'SELECT count(*) as n' + positions + (scoped ? join : '') + filter
          )
          .get(...args)!.n
  // Sort only integer keys before loading the page's payloads for broad queries.
  const page =
    'SELECT i.article,' +
    column +
    ' AS position' +
    positions +
    (scoped ? join : '') +
    filter +
    ' AND ' +
    column +
    '>? ORDER BY ' +
    column +
    ' LIMIT ?'
  const take = stacked
    ? groupedLength(
        db
          .query<{ source: string }, (string | number)[]>(
            'SELECT a.source' + from + ' AND ' + column + '>? ORDER BY ' + column
          )
          .iterate(...args, after),
        pageSize,
        (row) => row.source
      )
    : limit
  const batch = db
    .query<{ payload: string; position: number }, (number | string)[]>(
      'SELECT a.payload,p.position FROM (' +
        page +
        ') p CROSS JOIN articles a ON a.id=p.article ORDER BY p.position'
    )
    .all(...args, after, take + 1)
  const more = batch.length > take
  if (more) batch.pop()
  return json({
    version,
    total,
    rows: batch.map((row) => {
      const post = decode(row.payload)
      if (!compact) return post
      const { title, url, published, source } = post
      return { title, url, published, source: source.name }
    }),
    next: more ? batch.at(-1)!.position : null
  })
}
