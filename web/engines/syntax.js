import { Parser, Language, Query } from 'web-tree-sitter'
import { guard } from './helpers'
export async function run({ text, mode, other, base, id }) {
  guard(text.length <= 60000 && other.length < 2000, 'Use a smaller source or query.')
  await Parser.init({ locateFile: () => base + 'web-tree-sitter.wasm' })
  const lang = await Language.load(
    base +
      'tree-sitter-' +
      ({ 'C++': 'cpp', 'C#': 'c-sharp' }[mode] ?? mode.toLowerCase()) +
      '.wasm'
  )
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
  let output = ''
  if (id === 'source-sexpr') output = tree.rootNode.toString()
  else if (id.startsWith('source-')) {
    const stats = new Map(),
      names = new Map()
    const selectors = {
      'source-outline':
        /^(function|class|method|interface|enum|struct|type|module|namespace|trait|impl|constructor|fn|singleton_method)(?:_declaration|_definition|_item|_alias_declaration|_spec)?$/,
      'source-strings':
        /^(?:string|template_string|(?:raw_|interpreted_|verbatim_|encapsed_)?string_literal|raw_string|encapsed_string|string_value|quoted_string)$/,
      'source-comments': /comment$/,
      'source-calls':
        /^(call|call_expression|method_invocation|new_expression|object_creation_expression|function_call_expression|member_call_expression|command)$/,
      'source-imports':
        /^(import_statement|import_from_statement|import_declaration|preproc_include|use_declaration|namespace_use_declaration|using_directive|import|include_statement)$/
    }
    let total = 0,
      branches = 0,
      loops = 0,
      deepest = 0
    function visit(n, depth) {
      guard(depth < 200 && ++total <= 60000, 'Use a smaller, less deeply nested source file.')
      deepest = Math.max(deepest, depth)
      const key = n.type
      stats.set(key, (stats.get(key) || 0) + 1)
      if (
        /^(?:if|elif|switch|conditional|ternary|match|case|catch)(?:_statement|_expression|_clause)?$/.test(
          key
        )
      )
        branches++
      if (
        /^(?:for|for_in|while|do|loop|foreach|enhanced_for)(?:_statement|_expression)?$/.test(key)
      )
        loops++
      if (id === 'source-identifiers' && /identifier$/.test(key)) {
        const label = n.text
        if (!names.has(label)) names.set(label, { n, count: 0 })
        names.get(label).count++
      } else if (
        (id === 'source-tokens' && n.childCount === 0) ||
        (n.isNamed && selectors[id]?.test(key))
      ) {
        add(n, key + ' · ' + n.text.split(/\r?\n/, 1)[0].trim().slice(0, 100))
      }
      for (const child of n.children) visit(child, depth + 1)
    }
    visit(tree.rootNode, 0)
    if (id === 'source-identifiers')
      for (const [label, item] of [...names].sort((a, b) => b[1].count - a[1].count))
        add(item.n, item.count + ' × ' + label)
    if (id === 'source-shape')
      output = [...stats]
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => name + '  ' + count)
        .join('\n')
    if (id === 'source-complexity')
      output = [
        'Nodes  ' + total,
        'Maximum depth  ' + deepest,
        'Branch nodes  ' + branches,
        'Loop nodes  ' + loops
      ].join('\n')
  } else if (id === 'syntax-query') {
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
    value:
      output ||
      (nodes.length
        ? nodes.map((n) => n.label).join('\n')
        : id === 'syntax-errors'
          ? 'No parse errors.'
          : 'No matches.'),
    nodes
  }
}
