import { renderMermaidSVG } from 'beautiful-mermaid'
import { repo } from '../shared'
import type { DocumentEntry } from './catalog'

function unescapeText(text: string) {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
}
function diagram(code: string) {
  const source = unescapeText(code)
  const svg = renderMermaidSVG(source, {
    bg: '#142420',
    fg: '#dcf5eb',
    accent: '#7bdabb',
    font: 'Arial'
  }).replace(/@import url\([^\n]+/g, '')
  const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  return { src, source }
}
export function renderGuide(doc: DocumentEntry, guides: DocumentEntry[]) {
  const base = new URL(doc.path + '.md', 'https://docs.invalid')
  const raw = Bun.markdown.html(doc.markdown, {
    headings: { ids: true },
    noHtmlBlocks: true,
    noHtmlSpans: true
  })
  // Keep large catalog tables within the HTML budget, including the RSC copy.
  const html = raw
    .replace(/<(td|th) align="right">/g, '<$1 class="r">')
    .replace(/<a href="([^"]+)"/g, (_match, href: string) => {
      const target = new URL(unescapeText(href), base)
      if (!['https:', 'http:', 'mailto:'].includes(target.protocol)) return '<a'
      if (target.origin !== base.origin || href.startsWith('#')) return _match
      const local = guides.find((g) => g.path + '.md' === target.pathname)
      const kind =
        target.pathname.split('/').at(-1)?.includes('.') || target.pathname === '/Dockerfile'
          ? 'blob'
          : 'tree'
      const path =
        local?.path ??
        (href.startsWith('/') ? target.pathname : repo + '/' + kind + '/main' + target.pathname)
      return '<a href="' + Bun.escapeHTML(path + target.search + target.hash) + '"'
    })
    .replaceAll(
      '<table>',
      '<div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable table"><table>'
    )
    .replaceAll('</table>', '</table></div>')

  const sections = Array.from(html.matchAll(/<h2 id="([^"]+)">(.+?)<\/h2>/g), (m) => ({
    id: m[1],
    label: unescapeText(m[2].replace(/<[^>]+>/g, ''))
  }))
  const parts = html.split(/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g)
  let label = doc.title
  const blocks = parts.map((part, index) => {
    const id = doc.slug + '-' + index
    if (index % 2) return { id, image: diagram(part), label }
    const heading = Array.from(part.matchAll(/<h[23] [^>]*>(.+?)<\/h[23]>/g)).at(-1)
    if (heading) label = unescapeText(heading[1].replace(/<[^>]+>/g, ''))
    // Markdown is already escaped. Preserve tags, link targets and literal code samples.
    const body = part.replace(/<code\b[^>]*>[\s\S]*?<\/code>|<[^>]+>|\bCSBuddy\b/g, (token) =>
      token === 'CSBuddy' ? '<span class="csbuddy-wordmark">CSBuddy</span>' : token
    )
    return { id, html: body }
  })
  return { blocks, sections }
}
