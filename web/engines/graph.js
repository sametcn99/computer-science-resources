import { analyze } from './graph-analysis'
import { instance } from '@viz-js/viz'
import { asset, guard } from './helpers'
export async function run({ text, id, mode, other }) {
  guard(text.length <= 12000, 'Use a smaller graph.')
  let dot = text,
    steps = [],
    summary = 'Graphviz DOT'
  if (id !== 'dot') {
    const graph = new Map()
    const node = (s) => {
      guard(
        typeof s === 'string' && /^[A-Za-z0-9_.-]{1,60}$/.test(s),
        'Use short names with letters, digits, dots, underscores or hyphens.'
      )
      if (!graph.has(s)) graph.set(s, new Set())
      return graph.get(s)
    }
    for (const row of text
      .trim()
      .split(/\r?\n/)
      .filter((x) => x.trim())) {
      const [a, ...rest] = row
        .trim()
        .replace(/->|:/g, ' ')
        .split(/[\s,]+/)
        .filter(Boolean)
      const v = node(a)
      for (const b of rest) {
        node(b)
        v.add(b)
      }
    }
    guard(graph.size && graph.size <= 120, 'Enter up to 120 nodes.')
    const lines = []
    for (const [a, list] of graph) {
      lines.push('"' + a + '";')
      for (const b of list) lines.push('"' + a + '" -> "' + b + '";')
    }
    dot = 'digraph G { rankdir=LR; ' + lines.join('\n') + ' }'
    const seen = new Set(),
      active = new Set()
    if (id.startsWith('graph-')) {
      summary = analyze(graph, id, other, dot)
      if (id === 'graph-reverse') dot = dot.replace('rankdir=LR;', 'rankdir=RL; edge [dir=back];')
    } else if (id === 'dependencies') {
      function cycle(a) {
        if (active.has(a)) return true
        if (seen.has(a)) return false
        active.add(a)
        seen.add(a)
        for (const b of graph.get(a)) if (cycle(b)) return true
        active.delete(a)
        return false
      }
      summary =
        graph.size +
        ' modules · ' +
        ([...graph.keys()].some(cycle) ? 'Cycle detected' : 'No cycles')
    } else {
      const start = other.trim()
      guard(graph.has(start), 'Choose a starting node from your graph.')
      const queue = [start]
      while (queue.length) {
        const current = mode === 'BFS' ? queue.shift() : queue.pop()
        if (seen.has(current)) continue
        seen.add(current)
        steps.push(current)
        const next = [...graph.get(current)]
        queue.push(...(mode === 'BFS' ? next : next.reverse()))
      }
      summary = mode + ' · ' + steps.length + ' of ' + graph.size + ' nodes\n' + steps.join(' → ')
    }
  }
  guard(
    !/[<>]/.test(dot.replaceAll('->', '')) &&
      !/\b(?:href|url|image|shapefile|stylesheet|fontpath|imagepath|src)\s*=/i.test(dot),
    'Use plain DOT without HTML labels, links or external resources.'
  )
  const viz = await instance()
  const svg = viz.renderString(dot, {
    format: 'svg',
    graphAttributes: { bgcolor: '#f0f7f5', pad: '0.25' },
    nodeAttributes: {
      style: 'filled',
      fillcolor: '#d0eee6',
      color: '#215845',
      fontname: 'Helvetica'
    },
    edgeAttributes: { color: '#376e64' }
  })
  guard(
    svg.length < 1000000 && !/<(?:script|a|image|foreignObject)\b|\son\w+=|url\(/i.test(svg),
    'Use a smaller plain graph without links.'
  )
  return { value: summary, steps, downloads: [asset('graph.svg', svg, 'image/svg+xml')] }
}
