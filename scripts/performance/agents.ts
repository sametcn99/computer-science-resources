import { options, save, snapshot, summary } from './common'
import type { ToolName } from '../../web/app/webmcp/schema'

const { base, runs, output, values } = options('agents', 30, ['--publisher'])
const before = await snapshot(base)
async function get(path: string) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  })
  if (!response.ok) throw Error(path + ' ' + response.status)
  return response.json()
}
const ard = await get('/.well-known/ard.json')
const card = await get('/.well-known/agent-card.json')
const queries = new Set<string>([
  ...ard.entries[0].representativeQueries,
  ...card.skills[0].examples,
  'SQL',
  'free SQL',
  'free beginner SQL resources with exercises',
  'beginner SQL joins lab',
  'SQL exercises',
  'algorithms',
  'Docker',
  'Docker lab',
  'hands-on Docker lab',
  'k8s',
  'C++',
  'leetcdoe',
  'ücretsiz SQL',
  'https://leetcode.com/'
])
const quality = []
for (const q of queries) {
  const response = await get('/api/v1/resources?query=' + encodeURIComponent(q))
  const md = await fetch(base + '/.well-known/search?q=' + encodeURIComponent(q), {
    signal: AbortSignal.timeout(15000)
  })
  if (!md.ok) throw Error('Search failed')
  const text = await md.text()
  const links = Array.from(
    text.matchAll(/\[Details\]\(https?:\/\/[^/]+\/resource\/([^)]+)\)/g),
    (m) => m[1]
  )
  const expected = response.resources.slice(0, 20).map((r: { slug: string }) => r.slug)
  if (JSON.stringify(links) !== JSON.stringify(expected))
    throw Error('Markdown order differs for ' + q)
  quality.push({
    q,
    total: response.total,
    shown: links.length,
    suggestion: response.suggestion,
    top: response.resources.slice(0, 3).map((r: { name: string }) => r.name)
  })
}

// The offline publication has no guaranteed publisher names. Resolve outside the timer.
const publisher =
  values.get('--publisher') === 'first'
    ? (await get('/api/v1/rss/posts?limit=1')).rows[0].source.name
    : (values.get('--publisher') ?? 'The New Stack')
const since = new Date(Date.parse(before.rss.updated) - 7 * 86400000).toISOString()
const results: Record<string, unknown> = {}
type Item = { name: string; slug: string; price: string }
for (const scenario of ['sql.serial', 'sql.parallel', 'sql.batch', 'docker', 'rss', 'rss.limit']) {
  const samples = []
  let evidence: unknown
  for (let i = 0; i <= runs; i++) {
    let calls = 0,
      bytes = 0
    async function tool(tool: ToolName, input: object = {}) {
      calls++
      const response = await fetch(base + '/api/webmcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool, input }),
        signal: AbortSignal.timeout(15000),
        redirect: 'error'
      })
      if (!response.ok) throw Error(tool + ' ' + response.status)
      const raw = await response.bytes()
      bytes += raw.length
      return JSON.parse(new TextDecoder().decode(raw))
    }
    const start = performance.now()
    if (scenario.startsWith('sql')) {
      const directory = await tool('list_resource_categories')
      const topic = directory.categories
        .flatMap((c: { topics: unknown[] }) => c.topics)
        .find((t: { id: string }) => t.id === 'sql-practice')
      const list = await tool('browse_collection', {
        collection: topic.path,
        query: 'SQL',
        price: 'free'
      })
      const items: Item[] = list.resources.slice(0, 3)
      if (items.length !== 3 || items.some((row) => row.price !== 'free'))
        throw Error('Expected three free SQL results')
      const details = (row: Item) => tool('get_resource_details', { slug: row.slug })
      const profiles = []
      if (scenario === 'sql.batch')
        profiles.push(
          ...(await tool('get_resource_details_batch', { slugs: items.map((item) => item.slug) }))
            .results
        )
      else if (scenario === 'sql.parallel')
        profiles.push(...(await Promise.all(items.map(details))))
      else for (const row of items) profiles.push(await details(row))
      if (profiles.some((p, i) => p.slug !== items[i].slug || !p.summary))
        throw Error('Invalid SQL details')
      evidence = {
        total: list.total,
        profiles: profiles.map(({ name, summary }) => ({ name, summary }))
      }
    } else if (scenario === 'docker') {
      const list = await tool('browse_collection', { query: 'Docker lab' })
      const { slug } = list.resources[0]
      const detail = await tool('get_resource_details', { slug })
      const related = await tool('find_related_resources', { slug, limit: 3 })
      evidence = {
        total: list.total,
        name: detail.name,
        summary: detail.summary,
        related: related.resources.map((r: Item) => r.name)
      }
    } else {
      const list = await tool('list_rss_sources', { query: publisher })
      const source = list.sources.find((s: { name: string }) => s.name === publisher)
      if (!source) {
        evidence = { missingPublisher: true }
        break
      }
      const posts = await tool('search_rss_posts', {
        version: list.version,
        sources: [source.url],
        since,
        limit: scenario === 'rss.limit' ? 5 : 24,
        sort: 'newest'
      })
      if (
        posts.rows.some(
          (row: { published: string; source: { url: string } }) =>
            !row.published || row.published < since || row.source.url !== source.url
        )
      )
        throw Error('Unexpected article')
      evidence = {
        total: posts.total,
        returned: posts.rows.length,
        withSummary: posts.rows.slice(0, 5).filter((row: { summary: string }) => row.summary).length
      }
    }
    if (i) samples.push({ ms: performance.now() - start, bytes, calls })
  }
  results[scenario] = {
    evidence,
    time: samples.length ? summary(samples.map((s) => s.ms)) : null,
    samples
  }
}
await save(output, base, before, { runs, since, publisher, quality, results })
