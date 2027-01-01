import { Parser } from 'htmlparser2'
import { escapeText, escapeAttribute } from 'entities'
import { marked } from 'marked'
import Papa from 'papaparse'
import { type Operation, requireInput as check } from './operation'
type Element = { name: string; attrs: Record<string, string>; value: string }
const pretty = (v: unknown) => JSON.stringify(v, null, 2)
export const run: Operation = ({ id, text, mode }) => {
  if (id === 'html-list') {
    const tag = mode === 'Ordered' ? 'ol' : 'ul'
    return (
      '<' +
      tag +
      '>\n' +
      text
        .split(/\r?\n/)
        .map((s) => '  <li>' + escapeText(s) + '</li>')
        .join('\n') +
      '\n</' +
      tag +
      '>'
    )
  }
  if (id === 'html-paragraphs')
    return text
      .split(/\r?\n\s*\r?\n/)
      .map((s) => '<p>' + escapeText(s).replace(/\r?\n/g, '<br>') + '</p>')
      .join('\n')
  if (id === 'md-checklist') {
    const tasks = text
      .split(/\r?\n/)
      .map((s) => s.match(/^\s*[-*+] \[([ xX])\]\s+(.*)/))
      .filter((v) => !!v)
    const open = tasks.filter((v) => v[1] === ' ')
    return (
      tasks.length -
      open.length +
      ' of ' +
      tasks.length +
      ' completed\n' +
      open.map((v) => v[2]).join('\n')
    )
  }
  const source = id?.startsWith('md-') ? marked.parse(text, { async: false }) : text
  check(source.length <= 800000, 'Use a smaller page.')
  const stack: Element[] = [],
    nodes: Element[] = [],
    comments: string[] = [],
    content: string[] = [],
    rows: string[][] = []
  let tables = 0,
    depth = 0,
    span = false
  const parser = new Parser({
    onopentag(name, attrs) {
      const node = { name, attrs, value: '' }
      stack.push(node)
      nodes.push(node)
      check(stack.length < 100 && nodes.length < 40000, 'Use a simpler page.')
      if (name === 'table') {
        depth++
        tables++
      }
      if (name === 'tr' && depth === 1 && tables === 1) rows.push([])
      if (
        (name === 'td' || name === 'th') &&
        (Number(attrs.colspan) > 1 || Number(attrs.rowspan) > 1)
      )
        span = true
      if (name === 'br') content.push('\n')
    },
    ontext(value) {
      if (!stack.some((n) => ['style', 'script', 'template', 'head'].includes(n.name)))
        content.push(value)
      for (const node of stack)
        if (/^(?:a|h[1-6]|title|script|td|th)$/.test(node.name)) node.value += value
    },
    oncomment(v) {
      comments.push(v.trim())
    },
    onclosetag(name) {
      const node = stack.pop()
      if (name === 'table') depth--
      if ((name === 'th' || name === 'td') && depth === 1 && tables === 1)
        rows.at(-1)?.push(node?.value.trim() ?? '')
      if (/^(?:h[1-6]|p|li|div|section|article|tr|td|th|main)$/.test(name)) content.push('\n')
    }
  })
  parser.end(source)
  const tags = (s: string) => nodes.filter((n) => s.split(' ').includes(n.name))
  const heads = tags('h1 h2 h3 h4 h5 h6')
  switch (id) {
    case 'html-text':
      return content
        .join('')
        .split('\n')
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n')
    case 'html-comments':
      return comments.join('\n')
    case 'html-links':
    case 'md-links':
      return pretty(
        tags(id === 'md-links' ? 'a img' : 'a')
          .filter((n) => n.attrs.href || n.attrs.src)
          .map((n) => ({
            label: n.value.trim() || n.attrs.alt || '',
            url: n.attrs.href ?? n.attrs.src
          }))
      )
    case 'html-images':
      return pretty(
        tags('img').map(({ attrs: a }) => ({
          src: a.src,
          alt: a.alt ?? null,
          status:
            a.alt === undefined
              ? 'Missing'
              : a.alt === ''
                ? 'Empty, check decorative intent'
                : 'Present'
        }))
      )
    case 'html-outline':
      return heads
        .map(
          (n, i) =>
            n.name +
            '   ' +
            n.value.trim() +
            (Number(n.name[1]) > Number(heads[i - 1]?.name[1] ?? 0) + 1 ? '   (skipped level)' : '')
        )
        .join('\n')
    case 'html-meta':
      return pretty(
        tags('title meta link')
          .filter((n) => n.name !== 'link' || n.attrs.rel === 'canonical')
          .map((n) => (n.name === 'title' ? { title: n.value } : n.attrs))
      )
    case 'html-css':
    case 'html-ids': {
      const m = new Map<string, number>()
      for (const { attrs: a } of nodes)
        for (const k of id === 'html-css' ? (a.class ?? '').split(/\s+/) : [a.id])
          if (k) m.set(k, (m.get(k) ?? 0) + 1)
      if (id === 'html-css') return pretty(Object.fromEntries(m))
      return pretty({
        duplicates: [...m].filter(([, v]) => v > 1).map(([k]) => k),
        missing: tags('a')
          .map((n) => n.attrs.href)
          .filter((s) => s?.startsWith('#') && s.length > 1 && !m.has(s.slice(1)))
      })
    }
    case 'html-table':
    case 'md-table':
      check(
        rows.length && !span && rows[0].length && rows.every((r) => r.length === rows[0].length),
        'Use a rectangular table without merged cells.'
      )
      return Papa.unparse(rows)
    case 'html-data':
      return pretty(
        tags('script')
          .filter((n) => n.attrs.type === 'application/ld+json')
          .map((n) => JSON.parse(n.value))
      )
    case 'html-toc':
      return (
        '<ul>\n' +
        heads
          .filter((n) => n.attrs.id)
          .map(
            (n) =>
              '  <li><a href="#' +
              escapeAttribute(n.attrs.id) +
              '">' +
              escapeText(n.value) +
              '</a></li>'
          )
          .join('\n') +
        '\n</ul>'
      )
    case 'md-toc': {
      const used = new Set<string>(),
        seen = new Map<string, number>()
      return heads
        .map((n) => {
          const base =
            n.value
              .toLowerCase()
              .trim()
              .replace(/[^\p{L}\p{N} _-]/gu, '')
              .replace(/\s+/g, '-') || 'section'
          let slug = base,
            i = seen.get(base) ?? 1
          while (used.has(slug)) slug = base + '-' + i++
          seen.set(base, i)
          used.add(slug)
          return (
            '  '.repeat(Number(n.name[1]) - 1) +
            '- [' +
            n.value.replace(/[[\]]/g, '\\$&') +
            '](#' +
            slug +
            ')'
          )
        })
        .join('\n')
    }
    default:
      throw Error()
  }
}
