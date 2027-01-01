import { Parser, Language, Query } from 'web-tree-sitter'
import { guard } from './helpers'
export async function run({ text, mode, other, base, id }) {
  guard(text.length <= 60000 && other.length < 2000, 'Use a smaller source or query.')
  await Parser.init({ locateFile: () => base + 'web-tree-sitter.wasm' })
  const lang = await Language.load(base + 'tree-sitter-' + mode.toLowerCase() + '.wasm')
  const parser = new Parser()
  parser.setLanguage(lang)
  const tree = parser.parse(text),
    nodes = []
  function add(node, label) {
    guard(nodes.length < 2000, 'Narrow your search or use less source code.')
    nodes.push({
      start: node.startIndex,
      end: node.endIndex,
      label: label + '  ' + (node.startPosition.row + 1) + ':' + (node.startPosition.column + 1)
    })
  }
  if (id === 'syntax-query') {
    const query = new Query(lang, other)
    for (const { node, name } of query.captures(tree.rootNode, { matchLimit: 5000 }))
      add(node, '@' + name + ' · ' + node.type)
    query.delete()
  } else {
    const visit = (n, depth) => {
      guard(depth < 200, 'Use fewer levels of nesting.')
      if (id === 'syntax-tree' ? n.isNamed : n.isError || n.isMissing)
        add(
          n,
          (id === 'syntax-tree' ? '  '.repeat(depth) : '') +
            (n.isMissing ? 'Missing ' : '') +
            n.type
        )
      for (const child of n.children) visit(child, depth + 1)
    }
    visit(tree.rootNode, 0)
  }
  tree.delete()
  parser.delete()
  return {
    value: nodes.length
      ? nodes.map((n) => n.label).join('\n')
      : id === 'syntax-errors'
        ? 'No parse errors.'
        : 'No matches.',
    nodes
  }
}
