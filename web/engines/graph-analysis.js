import { guard } from './helpers'
export function analyze(graph, id, other, dot) {
  const keys = [...graph.keys()]
  const inverse = new Map(keys.map((k) => [k, new Set()]))
  for (const [u, list] of graph) for (const v of list) inverse.get(v).add(u)
  const neighbors = (k) => new Set([...graph.get(k), ...inverse.get(k)])
  function visit(start, edges) {
    const queue = [start],
      parent = new Map([[start, null]])
    for (const u of queue)
      for (const v of edges(u))
        if (!parent.has(v)) {
          parent.set(v, u)
          queue.push(v)
        }
    return parent
  }
  const reach = (k) => visit(k, (u) => graph.get(u))
  const list = (items) => items.join(', ') || '—'
  const lines = (f) => keys.map((k) => k + '  ' + f(k)).join('\n')
  switch (id) {
    case 'graph-dot':
      return dot
    case 'graph-degree':
      return 'Node  In  Out\n' + lines((k) => inverse.get(k).size + '  ' + graph.get(k).size)
    case 'graph-reverse':
      return lines((k) => [...inverse.get(k)].join(' '))
    case 'graph-matrix':
      return (
        '\t' +
        keys.join('\t') +
        '\n' +
        keys.map((k) => [k, ...keys.map((v) => Number(graph.get(k).has(v)))].join('\t')).join('\n')
      )
    case 'graph-reach':
      return lines((k) => list([...reach(k).keys()].filter((v) => v !== k)))
    case 'graph-sources':
      return [
        'Sources  ' + list(keys.filter((k) => !inverse.get(k).size && graph.get(k).size)),
        'Sinks  ' + list(keys.filter((k) => !graph.get(k).size && inverse.get(k).size)),
        'Isolated  ' + list(keys.filter((k) => !neighbors(k).size))
      ].join('\n')
    case 'graph-path': {
      const [a, b, ...extra] = other.trim().split(/\s+/)
      guard(graph.has(a) && graph.has(b) && !extra.length, 'Choose two vertices in the graph.')
      const parent = reach(a)
      if (!parent.has(b)) return 'No directed path.'
      const path = []
      for (let k = b; k !== null; k = parent.get(k)) path.unshift(k)
      return path.length - 1 + ' edges · ' + path.join(' → ')
    }
    case 'graph-order': {
      const remaining = new Set(keys),
        rounds = []
      while (remaining.size) {
        const next = [...remaining].filter(
          (k) => ![...inverse.get(k)].some((x) => remaining.has(x))
        )
        if (!next.length) return 'Cycle detected. Blocked vertices: ' + list([...remaining])
        rounds.push(rounds.length + 1 + '  ' + list(next))
        for (const k of next) remaining.delete(k)
      }
      return rounds.join('\n')
    }
    case 'graph-bipartite': {
      const colors = new Map()
      for (const start of keys)
        if (!colors.has(start)) {
          colors.set(start, 0)
          const queue = [start]
          for (const u of queue)
            for (const v of neighbors(u)) {
              if (colors.get(u) === colors.get(v)) return 'Conflict on edge ' + u + ' — ' + v
              if (!colors.has(v)) {
                colors.set(v, 1 - colors.get(u))
                queue.push(v)
              }
            }
        }
      return [0, 1]
        .map((c) => 'Set ' + (c + 1) + '  ' + list(keys.filter((k) => colors.get(k) === c)))
        .join('\n')
    }
    case 'graph-rank': {
      let score = new Map(keys.map((k) => [k, 1 / keys.length]))
      for (let i = 0; i < 100; i++) {
        const dangling = keys.reduce((sum, k) => sum + (graph.get(k).size ? 0 : score.get(k)), 0)
        score = new Map(
          keys.map((k) => [
            k,
            (0.15 + 0.85 * dangling) / keys.length +
              0.85 *
                [...inverse.get(k)].reduce((sum, u) => sum + score.get(u) / graph.get(u).size, 0)
          ])
        )
      }
      return (
        'Damping 0.85 · 100 iterations\n' +
        [...score]
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => k + '  ' + v.toFixed(6))
          .join('\n')
      )
    }
    default: {
      const pending = new Set(keys),
        groups = []
      for (const k of keys)
        if (pending.has(k)) {
          const back = visit(k, (u) => inverse.get(u))
          const group =
            id === 'graph-scc'
              ? [...reach(k).keys()].filter((v) => back.has(v))
              : [...visit(k, neighbors).keys()]
          for (const v of group) pending.delete(v)
          groups.push(list(group))
        }
      return groups.join('\n')
    }
  }
}
