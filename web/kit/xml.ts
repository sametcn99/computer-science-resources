import { SaxesParser } from 'saxes'
import { encodeXML, decodeXML } from 'entities'
import Papa from 'papaparse'
import { parse } from './records'
import { type Operation, requireInput as check, Invalid } from './operation'
type Node = { name: string; attributes: Record<string, string>; children: (Node | string)[] }
const elements = (node: Node) => node.children.filter((v): v is Node => typeof v !== 'string')
function extract(node: Node): string {
  return node.children.map((v) => (typeof v === 'string' ? v : extract(v))).join('')
}
function format(node: Node, indent = '', step = '  '): string {
  const tag =
    node.name +
    Object.entries(node.attributes)
      .map(([k, v]) => ' ' + k + '="' + encodeXML(v) + '"')
      .join('')
  if (!node.children.length) return '<' + tag + '/>'
  const inline = node.children.some((v) => typeof v === 'string' && v.trim())
  const content = inline
    ? node.children
        .map((v) => (typeof v === 'string' ? encodeXML(v) : format(v, indent, step)))
        .join('')
    : elements(node).length
      ? '\n' +
        elements(node)
          .map((v) => indent + step + format(v, indent + step, step))
          .join('\n') +
        '\n' +
        indent
      : encodeXML(extract(node))
  return '<' + tag + '>' + content + '</' + node.name + '>'
}
function encode(v: ReturnType<typeof parse>, depth = 0): string {
  check(depth < 70, 'Use at most 70 levels.')
  if (Array.isArray(v))
    return (
      '<array>' + v.map((x) => '<item>' + encode(x, depth + 1) + '</item>').join('') + '</array>'
    )
  if (v === null) return '<null/>'
  if (typeof v === 'object')
    return (
      '<object>' +
      Object.entries(v)
        .map(([k, t]) => '<field name="' + encodeXML(k) + '">' + encode(t, depth + 1) + '</field>')
        .join('') +
      '</object>'
    )
  return '<' + typeof v + '>' + encodeXML(String(v)) + '</' + typeof v + '>'
}
export const run: Operation = ({ id, text, other, mode, options }) => {
  if (id === 'xml-escape' && mode === 'Escape' && options?.context === 'Text')
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  if (id === 'xml-escape') return mode === 'Escape' ? encodeXML(text) : decodeXML(text)
  if (id === 'json-xml') {
    const result = encode(parse(text))
    check(!/\p{Cc}/u.test(result.replace(/[\r\n\t]/g, '')), 'Check for XML control characters.')
    return result
  }
  const parser = new SaxesParser(),
    stack: Node[] = [],
    nodes: Node[] = [],
    paths = new Map<string, number>()
  let depth = 0,
    attributes = 0,
    total = 0
  function count(k: string) {
    total += k.length
    check(total < 1000000, 'Use shorter names or fewer levels.')
    paths.set(k, (paths.get(k) ?? 0) + 1)
  }
  parser.on('doctype', () => {
    throw new Invalid('Remove the document type declaration. External entities are unsupported.')
  })
  parser.on('opentag', (tag) => {
    const node: Node = { name: tag.name, attributes: tag.attributes, children: [] }
    stack.at(-1)?.children.push(node)
    stack.push(node)
    nodes.push(node)
    depth = Math.max(depth, stack.length)
    check(depth <= 60 && nodes.length <= 20000, 'Use at most 60 levels and 20,000 elements.')
    const path = '/' + stack.map((v) => v.name).join('/')
    count(path)
    for (const k of Object.keys(tag.attributes)) {
      attributes++
      count(path + '/@' + k)
    }
  })
  parser.on('closetag', () => {
    stack.pop()
  })
  const add = (s: string) => {
    stack.at(-1)?.children.push(s)
  }
  parser.on('text', add)
  parser.on('cdata', add)
  parser.on('error', (e) => {
    throw new Invalid(e.message.slice(0, 160))
  })
  parser.write(text).close()
  const root = nodes[0]
  check(root, 'Enter an XML document.')
  switch (id) {
    case 'xml':
      return mode === 'Validate'
        ? 'Well-formed XML'
        : format(
            root,
            '',
            options?.indent === 'Tabs' ? '\t' : options?.indent === '4 spaces' ? '    ' : '  '
          )
    case 'xml-json':
      return JSON.stringify(
        root,
        (k, v) => (options?.attributes === 'Omit' && k === 'attributes' ? undefined : v),
        2
      )
    case 'xml-flat':
      return [...paths].map(([k, v]) => k + '   ' + v).join('\n')
    case 'xml-values':
      return nodes
        .filter((x) => x.name === other)
        .map(extract)
        .join('\n')
    case 'xml-attributes':
      return nodes
        .filter((x) => Object.hasOwn(x.attributes, other))
        .map((x) => x.name + '   ' + x.attributes[other])
        .join('\n')
    case 'xml-stats':
      return (
        'Elements  ' + nodes.length + '\nAttributes  ' + attributes + '\nMaximum depth  ' + depth
      )
    case 'xml-csv': {
      const records = elements(root)
        .filter((n) => !options?.row || n.name === options.row)
        .map((n) => {
          const fields = elements(n)
          check(
            fields.every((v) => !elements(v).length) &&
              new Set(fields.map((v) => v.name)).size === fields.length,
            'Use distinct flat fields per row.'
          )
          return Object.fromEntries([
            ...Object.entries(n.attributes).map(([k, v]) => ['@' + k, v]),
            ...fields.map((v) => [v.name, extract(v)])
          ])
        })
      const keys = [...new Set(records.flatMap((r) => Object.keys(r)))]
      check(
        keys.length && keys.length * records.length <= 100000,
        'Use a root containing rows with named fields.'
      )
      return Papa.unparse([
        keys,
        ...records.map((r) => keys.map((k) => (Object.hasOwn(r, k) ? r[k] : '')))
      ])
    }
    default:
      throw Error()
  }
}
