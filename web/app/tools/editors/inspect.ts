import Papa from 'papaparse'

export function jsonScan(text: string) {
  type Node = {
    start: number
    valueStart: number
    end: number
    label: string
    path: string
    depth: number
    kind: string
    duplicate: boolean
  }
  const nodes: Node[] = []
  const distribution = new Map<string, number>()
  const stack: {
    node: Node
    path: string
    keys: Map<string, Node>
    index: number
    array: boolean
  }[] = []
  let max = 0,
    at = 0
  try {
    JSON.parse(text)
  } catch (err) {
    const m = err instanceof Error && err.message.match(/position (\d+)/)
    const candidate = Array.from(text.matchAll(/"(?:\\[\s\S]|[^"\\])*"|,\s*(?=[\]}])/g)).find((x) =>
      x[0].startsWith(',')
    )
    at = m ? +m[1] : candidate ? candidate.index + candidate[0].length : text.length
    const left = text.slice(0, at)
    const near = left.match(/,\s*$/)?.[0]
    const fix =
      near && /[\]}]/.test(text[at]) ? left.slice(0, -near.length) + text.slice(at) : undefined
    const line = left.split('\n').length,
      column = at - left.lastIndexOf('\n')
    return {
      nodes,
      error:
        'Line ' +
        line +
        ' · column ' +
        column +
        ' — ' +
        (fix ? 'unexpected trailing comma.' : 'check quotes, commas and delimiters.'),
      at,
      fix
    }
  }
  let label = '',
    pos = 0,
    dupes = 0
  for (const m of text.matchAll(/"(?:\\[\s\S]|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g)) {
    const token = m[0],
      i = m.index
    if (token === ',' || token === ':') continue
    if (token === '}' || token === ']') {
      const open = stack.pop()
      if (open) open.node.end = i + 1
      continue
    }
    const parent = stack.at(-1)
    if (
      token.startsWith('"') &&
      parent &&
      !parent.array &&
      /^\s*:/.test(text.slice(i + token.length, i + token.length + 500))
    ) {
      label = JSON.parse(token)
      pos = i
      continue
    }
    const name = parent ? (parent.array ? String(parent.index++) : label) : 'Root'
    const path = parent ? parent.path + '/' + name.replaceAll('~', '~0').replaceAll('/', '~1') : ''
    const kind =
      token === '['
        ? 'array'
        : token === '{'
          ? 'object'
          : token.startsWith('"')
            ? 'string'
            : token === 'null'
              ? 'null'
              : /true|false/.test(token)
                ? 'boolean'
                : 'number'
    const previous = parent?.keys.get(name)
    const node: Node = {
      start: parent && !parent.array ? pos : i,
      valueStart: i,
      end: i + token.length,
      label: name,
      path,
      depth: stack.length,
      kind,
      duplicate: !!previous
    }
    if (previous) {
      previous.duplicate = true
      dupes++
    }
    parent?.keys.set(name, node)
    distribution.set(kind, (distribution.get(kind) ?? 0) + 1)
    nodes.push(node)
    if (token === '{' || token === '[')
      stack.push({ node, path, keys: new Map(), index: 0, array: token === '[' })
    max = Math.max(max, stack.length)
    if (nodes.length >= 2500 || max > 64) break
  }
  return { nodes, dupes, max, distribution }
}
export function readGrid(text: string) {
  const choices = [',', '\t', ';', '|'].map((delimiter) => {
    const { data, errors } = Papa.parse<string[]>(text, {
      delimiter,
      skipEmptyLines: true,
      preview: 201
    })
    const cols = data[0]?.length ?? 0
    const bad = data.findIndex((r) => r.length !== cols)
    const score = cols <= 1 ? 0 : (bad === -1 ? 1000 : 0) + Math.min(cols, 100) - errors.length
    return { data, errors, cols, bad, delimiter, score }
  })
  const result = choices.sort((a, b) => b.score - a.score)[0]
  const { data, cols } = result
  const stats = (data[0] ?? []).slice(0, 40).map((key, c) => {
    const values = data.slice(1).map((r) => r[c] ?? '')
    const used = values.filter(Boolean),
      lossy = used.some((v) => /^0\d/.test(v) || /^\d{16}/.test(v))
    return {
      key,
      distinct: new Set(used).size,
      blank: values.length - used.length,
      kind: !used.length
        ? 'empty'
        : lossy
          ? 'text · keep digits'
          : used.every((s) => /^(true|false)$/i.test(s))
            ? 'boolean'
            : used.every((s) => /^\d{4}-\d\d-\d\d$/.test(s))
              ? 'date'
              : used.every((s) => s.trim() && Number.isFinite(+s))
                ? 'number'
                : 'text'
    }
  })
  return { ...result, stats, cols }
}
export function rowOf(text: string, n: number) {
  let start = 0
  for (let i = 0; i < n; i++) {
    const j = text.indexOf('\n', start)
    if (j < 0) break
    start = j + 1
  }
  const end = text.indexOf('\n', start)
  return [start, end < 0 ? text.length : end] as const
}
