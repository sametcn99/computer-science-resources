import type { Database } from 'bun:sqlite'
import { type DiscoveryQuery, predicateGroups } from '../../../shared/discovery'
import { discoveryColumns } from '../../../shared/discovery-index'
import { normalize } from '../../../shared/search'
import type { Entry } from '../../../shared/resources'
import { type Post, redistribute } from '../../../shared/rss/posts'
import { expression } from '../search-db/common'

export type PublicPage<T> = { rows: T[]; next: number | null; total: number; version: string }

// No browser profile fields or raw FTS/SQL fragments cross this boundary.
// Use separate orderings and pagination for the two public sources.
function filters(plan: DiscoveryQuery, resources: boolean) {
  const where: string[] = []
  const args: (number | string)[] = []
  const terms: string[] = []
  if (plan.text) terms.push('(' + expression(plan.text, resources, discoveryColumns) + ')')
  for (const phrase of plan.phrases) terms.push('{' + discoveryColumns + '}:"' + phrase + '"')
  if (terms.length) {
    where.push('discovery_terms MATCH ?')
    args.push(terms.join(' AND '))
  }
  for (const { exclude, tags } of predicateGroups(plan)) {
    where.push(
      'a.id ' +
        (exclude ? 'NOT ' : '') +
        'IN (SELECT item FROM discovery_facets WHERE tag IN (' +
        tags.map(() => '?').join(',') +
        '))'
    )
    args.push(...tags)
  }
  if (plan.publishedFrom !== undefined) {
    where.push('d.stamp>=?')
    args.push(plan.publishedFrom)
  }
  if (plan.publishedUntil !== undefined) {
    where.push('d.stamp<?')
    args.push(plan.publishedUntil)
  }
  return { where, args, match: terms.length > 0 }
}

export function findResources(
  db: Database,
  plan: DiscoveryQuery,
  offset: number,
  size: number,
  version: string,
  ranking?: string
): PublicPage<Entry> {
  const { where, args, match } = filters(plan, true)
  const from =
    ' FROM membership m JOIN items a ON a.id=m.id ' +
    (match ? 'JOIN discovery_terms ON discovery_terms.rowid=a.id ' : '') +
    "WHERE m.base='/'" +
    where.map((test) => ' AND ' + test).join('')
  const total = db
    .query<{ n: number }, (string | number)[]>('SELECT count(*) n' + from)
    .get(...args)!.n
  const order = match
    ? '(a.url=?) DESC,(a.compact=?) DESC,bm25(discovery_terms,12,4,1,2,2,2,3,4,1,1,1,8),'
    : ''
  if (match) args.push(plan.text, normalize(plan.text || plan.phrases[0]).replaceAll(' ', ''))
  const cte = ranking
    ? 'WITH ranked AS MATERIALIZED (SELECT i.id,k.key position FROM json_each(?) k JOIN items i ON i.url=k.value) '
    : ''
  const ranked = ranking
    ? from.replace("WHERE m.base='/'", "LEFT JOIN ranked r ON r.id=a.id WHERE m.base='/'")
    : from
  const position = ranking ? 'coalesce(r.position,m.position),m.position' : 'm.position'
  if (ranking) args.unshift(ranking)
  const rows = db
    .query<{ payload: string }, (string | number)[]>(
      cte + 'SELECT a.payload' + ranked + ' ORDER BY ' + order + position + ' LIMIT ? OFFSET ?'
    )
    .all(...args, size, offset)
    .map((row) => JSON.parse(row.payload) as Entry)
  return { version, total, rows, next: offset + rows.length < total ? offset + rows.length : null }
}

export function findArticles(
  db: Database,
  plan: DiscoveryQuery,
  cursor: number,
  size: number,
  version: string,
  now = Date.now()
): PublicPage<Post> {
  const { where, args, match } = filters(plan, false)
  const from =
    (match
      ? ' FROM discovery_terms CROSS JOIN positions p ON p.article=discovery_terms.rowid'
      : ' FROM positions p') +
    ' JOIN articles a ON a.id=p.article JOIN discovery_dates d ON d.item=a.id WHERE p.slot=(SELECT slot FROM publications WHERE version=?) AND (d.expires IS NULL OR d.expires>?)' +
    where.map((test) => ' AND ' + test).join('')
  args.unshift(version, now)
  const total = db
    .query<{ n: number }, (string | number)[]>('SELECT count(*) n' + from)
    .get(...args)!.n
  const rows = db
    .query<{ payload: string; position: number }, (string | number)[]>(
      'SELECT a.payload,p.id position' + from + ' AND p.id>? ORDER BY p.id LIMIT ?'
    )
    .all(...args, cursor, size + 1)
  const more = rows.length > size
  if (more) rows.pop()
  return {
    version,
    total,
    rows: rows.map((row) => redistribute(JSON.parse(row.payload) as Post)),
    next: more ? rows.at(-1)!.position : null
  }
}
