import { limitQuery } from '../shared/search'
import { deriveFacets, groups } from '../shared/resource-facets'
import { readFilters } from '../web/app/rss/filters'
import { expect } from 'bun:test'
import { buildCatalog } from '../web/app/search-db/build'
import { queryCatalog } from '../web/app/search-db/catalog'
import type { Entry } from '../web/app/shared'

function row(name: string, description: string, price = 'free'): Entry {
  const slug = name.toLowerCase().replaceAll(' ', '')
  return {
    name,
    addedAt: '2026-05-16T21:47:34Z',
    description,
    price,
    slug,
    url: 'https://example.org/' + slug,
    category: 'courses',
    topic: 'Programming'
  }
}
const rows = [
  row('Daily', 'LeetCode and Python practice'),
  row('LeetCode', 'Python and JavaScript challenges', 'freemium'),
  row('Google Learn', 'Artificial intelligence, C++ and Java'),
  row('Gophercises', 'Go coding exercises'),
  row('Café', 'C# courses')
]
const db = buildCatalog(
  undefined,
  [{ page: 1, collection: { base: '/', rows } }],
  new Map([['courses', 'Online courses']])
)
const names = (q: string) => queryCatalog(db, q.trim())!.rows.map((r) => r.name)
// A short prefix in a brand must not crowd out a matching topic when the
// first page fills up. Keep the quizzes discoverable in the following page.
const direct = { ...row('Sample Lab', 'Use the database'), topic: 'SQL & Database Practice' }
const quizzes = Array.from({ length: 30 }, (_, i) => row('SQLZoo Quiz ' + i, 'SQLZoo practice'))
const crowded = buildCatalog(
  undefined,
  [{ page: 1, collection: { base: '/', rows: [...quizzes, direct] } }],
  new Map([['courses', 'Practice']])
)
const firstPage = queryCatalog(crowded, 'SQL practice')!
const nextPage = queryCatalog(crowded, 'SQL practice', '/', 'all', '0', 2)!
expect(firstPage.total).toBe(31)
expect(firstPage.rows[0].url).toBe(direct.url)
expect(new Set([...firstPage.rows, ...nextPage.rows].map((r) => r.url)).size).toBe(31)
expect(queryCatalog(crowded, 'practice sql')!.rows[0].url).toBe(direct.url)
expect(queryCatalog(crowded, 'SQLZoo Quiz 2')!.rows[0].url).toBe(quizzes[2].url)
crowded.close()
expect(names('leet code')[0]).toStrictEqual('LeetCode')
expect(names(' PYTHON   free ')).toStrictEqual(['Daily'])
expect(names('free python')).toStrictEqual(names('python free'))
expect(names('python online freemium')).toStrictEqual(['LeetCode'])
expect(names('cafe')).toStrictEqual(['Café'])
expect(names('js')).toStrictEqual(['LeetCode'])
expect(names('java')).toStrictEqual(['Google Learn'])
expect(names('Go')).toStrictEqual(['Gophercises'])
expect(names('ai')).toStrictEqual(['Google Learn'])
expect(names('C++')).toStrictEqual(['Google Learn'])
expect(names('C#')).toStrictEqual(['Café'])
expect(names(rows[1].url)[0]).toBe('LeetCode')
expect(names('leetcdoe')).toStrictEqual([])
expect(queryCatalog(db, 'leetcdoe')?.suggestion).toBe('LeetCode')
expect(queryCatalog(db, 'unknown')?.suggestion).toBe(undefined)
const boundary = 'a'.repeat(199) + '😀'
expect(limitQuery(boundary + 'z')).toBe(boundary)
expect(limitQuery('😀'.repeat(201))).toBe('😀'.repeat(200))
expect(readFilters(new URLSearchParams({ q: '  ' + boundary + '  ' })).query).toBe(boundary)

// Grouped filtered results must follow the flat SQL order, including partial and replaced ranks.
for (const rank of [undefined, JSON.stringify([rows[1].url]), JSON.stringify([rows[0].url])]) {
  for (const [term, price, sort] of [
    ['python', 'all', '0'],
    ['', 'free', '1'],
    ['', 'all', '2'],
    ['leetcdoe', 'all', '0']
  ]) {
    const flat = queryCatalog(db, term, '/', price, sort, 1, false, false, false, rank)!
    const grouped = queryCatalog(db, term, '/', price, sort, 100, false, false, true, rank)!
    expect(grouped.rows).toEqual(flat.rows)
    expect(grouped.total).toBe(flat.total)
    expect(grouped.page).toBe(1)
    expect(grouped.suggestion).toBe(flat.suggestion)
    expect(grouped.stacks).toEqual(flat.total > 1 ? { 0: flat.total } : {})
  }
}
db.close()
console.log('Verified search ranking, aliases, filters, URL matching and spelling suggestions.')

// Match an account constraint as one concept, even with other words or facet filters.
const access = buildCatalog()
const search = (q: string, tags: string[] = []) =>
  queryCatalog(access, q, '/', 'all', '0', 1, false, false, false, undefined, tags)!
for (const wording of [
  'no account',
  'without signup',
  'no sign-up',
  'without registration',
  'without signing up',
  'without an account'
]) {
  const answer = search('SQL practice ' + wording).rows.map((r) => r.name)
  expect(answer).toContain('SpeedQL')
  expect(answer).toContain('Postgres Lab')
  expect(answer).not.toContain('SiteQL')
}
expect(search('SQL practice without signup', ['Browser']).rows.map((r) => r.name)).toContain(
  'Postgres Lab'
)
for (const wording of [
  'free beginner SQL practice in browser without signup',
  'SQL practice for beginners in the browser no account'
]) {
  const rows = search(wording).rows
  expect(rows.map((r) => r.name)).toContain('Postgres Lab')
  for (const row of rows)
    for (const tag of ['Browser', 'Beginner', 'No account']) expect(row.labels).toContain(tag)
}
expect(search('Postgres Lab', ['Local']).total).toBe(0)
expect(search('SQL practcie without signup').suggestion).toBe('SQL practice no account')
expect(search('', ['No account']).total).toBe(search('no account').total)
expect(search('', ['No account', 'Account required']).total).toBe(0)
// The same guest demo can exist alongside a mandatory sign-in for the exercises.
for (const [url, rule] of [
  ['https://site-ql.com/en', 'Account required'],
  ['https://www.sqlpractice.in/practice', 'No account'],
  ['https://codeutility.io/quizzes', 'Account optional'],
  ['https://interviewing.io/', 'Account required'],
  ['https://codingbat.com/', 'Account optional'],
  ['https://www.theodinproject.com/', 'Account optional'],
  ['https://wiki.tuhs.org/publications/papers/', 'No account']
]) {
  const hits = search(url, [rule]).rows
  const item = hits.find((r) => r.url === url)
  expect(
    item?.labels?.filter((tag) => groups.Access.includes(tag)),
    url
  ).toEqual([rule])
  for (const other of groups.Access.filter((tag) => tag !== rule))
    expect(
      search(url, [other]).rows.some((r) => r.url === url),
      url
    ).toBeFalse()
}
const sample = row(
  'Guest sample',
  'No account needed for a sample. Full access requires signing in.'
)
const tags = (r: Entry, info?: Record<string, string>) =>
  deriveFacets(r, '', Date.now(), info).filter((tag) => groups.Access.includes(tag))
expect(tags(sample)).toEqual([])
const date = '2026-05-17'
const reviewed = { ...sample, accessCheck: { status: 'reviewed' as const, date } }
expect(tags(reviewed)).toEqual([])
expect(tags(reviewed, { access: 'Account required' })).toEqual(['Account required'])
expect(
  tags({ ...sample, accessCheck: { status: 'unconfirmed', date } }, { access: 'No account' })
).toEqual([])
access.close()
console.log(
  'Verified reviewed account rules, demos, positive and negative filters and uncertain access.'
)
