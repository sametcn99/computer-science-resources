import { catalogDatabase, queryCatalog } from './search-db/catalog'
import { maxQuery } from '../../shared/search'
import { pages, sections } from './catalog'
import { agentSearch, origin, repo, resourcePath, siteName, type Entry } from './shared'

export const archive = pages.get('/')!.collection
export const searchDescription =
  'Find computer science courses, labs and practice resources by keyword, topic or platform.'
export { maxQuery }
export const serverInfo = { name: 'csbuddy', version: '1.0.0' }

export function plain(value: string) {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/[\\[\]*_`<>]/g, '\\$&')
}
export function links(rows: Entry[]) {
  return rows
    .map(
      (r) =>
        `- [${plain(r.name)}](<${new URL(r.url).href}>) (${r.price}, ${plain(r.topic)}) — ${plain(r.description)} [Details](${origin}${resourcePath(r)})`
    )
    .join('\n')
}
export function markdown(body: string, headers: Record<string, string> = {}) {
  return new Response(body + '\n', {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      ...headers
    }
  })
}
export function indexText() {
  const categories = sections.map(
    (s) => `- [${plain(s.name)}](${origin}/resources/${s.id}): ${s.count} resources`
  )
  return [
    '# ' + siteName,
    '> ' + archive.description,
    '## Categories',
    categories.join('\n'),
    '## Access',
    [
      `- [Full resource list](${origin}/llms-full.txt)`,
      `- [Search](${origin}/.well-known/search?q=sql): GET with a URL-encoded q parameter (1–${maxQuery} characters). Returns up to 20 results. Use the full list for exhaustive queries.`,
      `- [Interactive API reference](${origin}/api-reference)`,
      `- [OpenAPI](${origin}/openapi.json)`,
      `- [MCP server card](${origin}/.well-known/mcp/server-card.json): POST to ${origin}/mcp via Streamable HTTP.`,
      `- [A2A Agent Card](${origin}/.well-known/agent-card.json)`,
      `- [Contribution guide](${repo}/blob/main/CONTRIBUTING.md)`
    ].join('\n'),
    'Request any public collection with Accept: text/markdown. Search is read-only and requires no authentication.'
  ].join('\n\n')
}
export function frontMatter() {
  return [
    '---',
    'agent:',
    ...Object.entries(agentSearch).map(([key, value]) => '  ' + key + ': ' + JSON.stringify(value)),
    '---'
  ].join('\n')
}
export async function search(query: string) {
  const { rows, total } = queryCatalog(await catalogDatabase(), query)!
  return [
    `# Search results for: "${plain(query)}"`,
    total
      ? `Showing ${Math.min(20, total)} of ${total} matches.`
      : 'No matches. Try a shorter keyword.',
    links(rows.slice(0, 20)),
    `[Full archive](${origin}/llms-full.txt)`
  ].join('\n\n')
}
