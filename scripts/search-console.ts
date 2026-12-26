// Local, read-only Search Console diagnostics. Keep credentials and raw queries out of logs.
import { rssSample, rssPerformance } from './rss-console'
import { all } from '../shared/catalog'
import { mkdir, writeFile } from 'node:fs/promises'

const origin = 'https://csbuddy.dev'
const rssOnly = Bun.argv.includes('--rss')
const root = '.performance/search-console' + (rssOnly ? '/rss' : '')
const selection = [
  ...[
    '/resources/articles-research/research-archives/page/8',
    '/resources/articles-research/research-archives/free/page/8',
    '/resources/interactive/coding-exercises/page/6',
    '/resources/page/6',
    '/resources/page/81'
  ].map((path) => ({ group: 'large', path })),
  ...[
    'learn.microsoft.com-en-us-training-modules-create-razor-pages-aspnet-core-fb1f1b1f75',
    'www.freecodecamp.org-learn-front-end-development-libraries-v9-lab-photogra-8881e163d3',
    'www.freecodecamp.org-learn-front-end-development-libraries-v9-lab-product-03589a7ad1',
    'www.freecodecamp.org-learn-front-end-development-libraries-v9-workshop-bug-f2d91e333e',
    'www.freecodecamp.org-learn-front-end-development-libraries-v9-workshop-for-59824b3050'
  ].map((slug) => ({ group: 'projects', path: '/resource/' + slug })),
  ...[
    'yeri.be-1fcdef3a82',
    'blog.skz.dev-2f43329893',
    'jakobs.dev-f3e00bf5c2',
    'underlap.org-5c21ddd508',
    'steffenhaeussler.github.io-05864d155f'
  ].map((slug) => ({ group: 'deep', path: '/resource/' + slug })),
  ...['', '/languages'].map((suffix) => ({
    group: 'freemium',
    path: '/resources/articles-research/personal-blogs' + suffix + '/freemium'
  })),
  { group: 'search', path: '/resources?q=sql' },
  { group: 'control', path: '/resource/sqlbolt.com' }
]

if (rssOnly) {
  const sample = await rssSample(origin, async (url) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
    if (!response.ok) throw Error('RSS sitemap HTTP ' + response.status)
    return response.text()
  })
  selection.splice(0, selection.length, ...sample)
} else {
  const rss = await fetch(origin + '/rss', {
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  })
  const post = (await rss.text()).match(/href="(\/rss\/post\/[a-z0-9-]+)"/)?.[1]
  if (!rss.ok || !post) throw Error('No current RSS example available')
  selection.push({ group: 'rss', path: post })
}
await mkdir(root, { recursive: true, mode: 0o700 })
async function save(name: string, data: unknown) {
  await writeFile(root + '/' + name + '.json', JSON.stringify(data, null, 2) + '\n', {
    mode: 0o600
  })
}
await save(
  'sample',
  selection.map(({ group, path }) => ({ group, url: origin + path }))
)
console.log('Prepared', selection.length, 'URLs in', root)
if (!Bun.argv.includes('--run')) process.exit(0)

const lookup = Bun.spawnSync(
  [
    'secret-tool',
    'lookup',
    'service',
    'google-search-console',
    'account',
    'csbuddy',
    'field',
    'token'
  ],
  { stdout: 'pipe', stderr: 'pipe' }
)
const token = lookup.stdout.toString().trim()
if (!lookup.success || !token)
  throw Error('Search Console access token unavailable from the project keyring')
async function request(endpoint: string, body?: unknown) {
  const response = await fetch(endpoint, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
    redirect: 'error'
  })
  if (!response.ok)
    throw Error(
      'Search Console HTTP ' +
        response.status +
        (response.status === 401
          ? ' (invalid or expired token)'
          : response.status === 403
            ? ' (check property permissions and OAuth scope)'
            : '')
    )
  return response.json()
}
const base = 'https://www.googleapis.com/webmasters/v3/sites'
const sites = await request(base)
const siteUrl = ['sc-domain:csbuddy.dev', origin + '/'].find((site) =>
  sites.siteEntry?.some(
    (r: { siteUrl: string; permissionLevel: string }) =>
      r.siteUrl === site && r.permissionLevel !== 'siteUnverifiedUser'
  )
)
if (!siteUrl) throw Error('No verified CSBuddy property accessible')
const site = base + '/' + encodeURIComponent(siteUrl)
const feeds = await request(site + '/sitemaps')
await save(
  'sitemap',
  feeds.sitemap?.filter(
    (s: { path: string }) => s.path === origin + (rssOnly ? '/rss/sitemap.xml' : '/sitemap.xml')
  ) ?? []
)
const inspections = []
for (const item of selection) {
  const data = await request(
    'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
    { siteUrl, inspectionUrl: origin + item.path, languageCode: 'en-US' }
  )
  const result = data.inspectionResult?.indexStatusResult
  inspections.push({
    ...item,
    coverage: result?.coverageState,
    verdict: result?.verdict,
    lastCrawl: result?.lastCrawlTime,
    userCanonical: result?.userCanonical,
    googleCanonical: result?.googleCanonical
  })
}
await save('inspections', inspections)
const map = new Map(all.map((r) => ['/resource/' + r.slug, r]))
const day = 86400000
const date = (time: number) => new Date(time).toISOString().slice(0, 10)
const latest = await request(site + '/searchAnalytics/query', {
  startDate: date(Date.now() - 14 * day),
  endDate: date(Date.now()),
  dataState: 'final',
  dimensions: ['date']
})
const final = Date.parse(latest.rows?.at(-1)?.keys[0] ?? '')
if (!Number.isFinite(final)) throw Error('No recent finalized days returned')
const lastYear = new Date(final)
lastYear.setUTCFullYear(lastYear.getUTCFullYear() - 1)
type Row = { keys: string[]; clicks: number; impressions: number; position: number; ctr: number }
for (const end of [final, final - 28 * day, lastYear.getTime()]) {
  const startDate = date(end - 27 * day)
  const endDate = date(end)
  if (rssOnly) {
    const report = await rssPerformance(
      (body) => request(site + '/searchAnalytics/query', body),
      startDate,
      endDate
    )
    await save(startDate, report)
    console.log(
      startDate,
      endDate,
      'RSS clicks',
      report.clicks,
      'impressions',
      report.impressions,
      'CTR',
      report.ctr,
      'position',
      report.position
    )
    continue
  }
  const output = []
  const limit = 25000
  for (let startRow = 0; ; startRow += limit) {
    const payload = {
      startDate,
      endDate,
      type: 'web',
      dimensions: ['page', 'query', 'device', 'country'],
      dataState: 'final',
      rowLimit: limit,
      startRow
    }
    const rows: Row[] = (await request(site + '/searchAnalytics/query', payload)).rows ?? []
    for (const {
      keys: [page, query, device, country],
      clicks,
      impressions,
      position,
      ctr
    } of rows) {
      const url = new URL(page)
      if (url.origin !== origin) continue
      const entry = map.get(url.pathname)
      const group =
        entry?.subtopic ??
        entry?.topic ??
        (url.pathname.startsWith('/rss/post/')
          ? 'rss'
          : url.pathname.startsWith('/resources')
            ? 'collection'
            : 'other')
      output.push({
        path: url.pathname,
        group,
        added: entry?.addedAt.slice(0, 10),
        brand: /cs[\s.-]*buddy/i.test(query),
        query,
        device,
        country,
        clicks,
        impressions,
        position,
        ctr
      })
    }
    if (rows.length < limit) break
  }
  const nonbrand = output.filter((r) => !r.brand)
  const clicks = nonbrand.reduce((v, row) => v + row.clicks, 0)
  const impressions = nonbrand.reduce((v, row) => v + row.impressions, 0)
  const position = nonbrand.reduce((v, row) => v + row.position * row.impressions, 0)
  await save(startDate, {
    startDate,
    endDate,
    nonbrand: {
      clicks,
      impressions,
      ctr: impressions ? clicks / impressions : null,
      position: impressions ? position / impressions : null
    },
    rows: output
  })
  console.log(startDate, endDate, 'returned rows', output.length)
}
