import semver from 'semver'
import { parse } from './records'
import { type Operation, requireInput as check } from './operation'
type Value = ReturnType<typeof parse>
function obj(v: Value) {
  check(v !== null && typeof v === 'object' && !Array.isArray(v), 'Enter a JSON object.')
  return v
}
function manifest(s: string) {
  const v = obj(parse(s)),
    map = new Map<string, string>()
  for (const key of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies'
  ]) {
    for (const [name, range] of Object.entries(obj(v[key] ?? {}))) {
      check(
        typeof range === 'string' && range.length <= 255,
        'Use string requirements (up to 255 characters).'
      )
      map.set(key + '/' + name, range)
    }
  }
  return map
}
function compare(a: Map<string, string>, b: Map<string, string>) {
  return JSON.stringify(
    {
      added: [...b.keys()].filter((k) => !a.has(k)),
      removed: [...a.keys()].filter((k) => !b.has(k)),
      changed: [...a]
        .filter(([k, v]) => b.has(k) && b.get(k) !== v)
        .map(([key, from]) => ({ key, from, to: b.get(key) }))
    },
    null,
    2
  )
}
function env(s: string) {
  return s.split(/\r?\n/).map((line) => {
    if (!line.trim() || line.trimStart().startsWith('#')) return { line, key: '' }
    const m = /^\s*(?:export\s+)?([a-zA-Z_]\w*)\s*=/.exec(line)
    check(m, 'Use single-line NAME=value assignments.')
    return { line: m[1] + '=', key: m[1] }
  })
}
function versions(text: string) {
  const list = text.trim().split(/[,\s]+/)
  check(
    list.length <= 3000 && list.every((v) => semver.valid(v)),
    'Use up to 3,000 valid semantic versions.'
  )
  return list
}
export const run: Operation = ({ id, mode, text, other }) => {
  const s = text.trim(),
    r = other.trim(),
    lines = s.split(/\r?\n/)
  switch (id) {
    case 'semver-compare':
      return s + [' < ', ' = ', ' > '][semver.compare(s, r) + 1] + r
    case 'semver-bump': {
      const v = semver.inc(s, mode as semver.ReleaseType)
      check(v, 'Use a semantic version.')
      return v
    }
    case 'semver-range': {
      check(r.length <= 255 && r && semver.validRange(r), 'Enter a valid npm version range.')
      return versions(s)
        .map((v) => v + '  ' + (semver.satisfies(v, r) ? 'Yes' : 'No'))
        .join('\n')
    }
    case 'semver-sort':
      return versions(s)
        .sort(mode === 'Newest' ? semver.rcompare : semver.compare)
        .join('\n')
    case 'semver-intersect':
      check(s && r && s.length + r.length <= 500, 'Use two short version ranges.')
      return semver.intersects(s, r) ? 'Ranges overlap.' : 'No overlap.'
    case 'package-diff':
      return compare(manifest(text), manifest(other))
    case 'package-scripts':
      return JSON.stringify(obj(obj(parse(text)).scripts ?? {}), null, 2)
    case 'package-ranges':
      return (
        [...manifest(text)]
          .map(
            ([key, v]) =>
              key +
              '  ' +
              v +
              '  ' +
              (semver.validRange(v)
                ? 'minimum ' + (semver.minVersion(v)?.version ?? 'none')
                : 'non-semver')
          )
          .join('\n') || 'No dependencies.'
      )
    case 'env-example':
      return env(text)
        .map((x) => x.line)
        .join('\n')
    case 'env-compare': {
      const names = (v: string) =>
        new Map(
          env(v)
            .filter((a) => a.key)
            .map((a) => [a.key, ''])
        )
      return compare(names(text), names(other))
    }
    case 'env-export':
    case 'json-env':
      return Object.entries(obj(parse(text)))
        .map(([k, v]) => {
          check(
            /^[a-zA-Z_]\w*$/.test(k) && typeof v !== 'object' && !/[\r\n\0]/.test(String(v)),
            'Use valid variable names and single-line scalar values.'
          )
          return id === 'env-export'
            ? 'export ' + k + "='" + String(v).replaceAll("'", "'\\''") + "'"
            : k + '=' + JSON.stringify(String(v))
        })
        .join('\n')
    case 'git-conventional': {
      const m = /^([a-z][\w-]*)(?:\(([^()\r\n]+)\))?(!)?: (.+)$/.exec(lines[0])
      check(m, 'Expected type(scope): description.')
      return JSON.stringify(
        {
          type: m[1],
          scope: m[2] ?? null,
          breaking: !!m[3] || /^BREAKING[ -]CHANGE: /m.test(text),
          description: m[4]
        },
        null,
        2
      )
    }
    case 'git-stats':
    case 'diff-paths': {
      const rows: { file: string; added: number; deleted: number }[] = []
      let hunk = false,
        old = ''
      for (const line of lines) {
        if (line.startsWith('diff --git ')) hunk = false
        else if (line.startsWith('@@ ')) hunk = true
        else if (!hunk && line.startsWith('--- ')) old = line.slice(4)
        else if (!hunk && line.startsWith('+++ '))
          rows.push({
            file: (line.slice(4) === '/dev/null' ? old : line.slice(4)).replace(/^[ab]\//, ''),
            added: 0,
            deleted: 0
          })
        else if (hunk && rows.length) {
          if (line[0] === '+') rows[rows.length - 1].added++
          if (line[0] === '-') rows[rows.length - 1].deleted++
        }
      }
      check(rows.length, 'Include --- and +++ file headers.')
      return id === 'diff-paths'
        ? rows.map((x) => x.file).join('\n')
        : JSON.stringify(rows, null, 2)
    }
    case 'conflict': {
      let state = 'plain'
      const out = []
      for (const line of text.split(/\r?\n/)) {
        if (/^<<<<<<< /.test(line)) {
          check(state === 'plain', 'Nested markers.')
          state = 'left'
        } else if (line === '=======') {
          check(state === 'left', 'Missing opening marker.')
          state = 'right'
        } else if (/^>>>>>>> /.test(line)) {
          check(state === 'right', 'Missing separator.')
          state = 'plain'
        } else if (
          state === 'plain' ||
          mode === 'Both' ||
          (state === 'left') === (mode === 'Current')
        )
          out.push(line)
      }
      check(state === 'plain', 'Unclosed conflict.')
      return out.join('\n')
    }
    case 'image-reference': {
      const m =
        /^((?:[\w.-]+(?::\d+)?\/)?[a-z0-9._/-]+)(?::([\w.-]+))?(?:@([a-z0-9]+:[a-f0-9]+))?$/.exec(s)
      check(m, 'Use a container image reference.')
      const parts = m[1].split('/')
      const registry =
        parts.length > 1 && (/[.:]/.test(parts[0]) || parts[0] === 'localhost')
          ? parts.shift()
          : 'docker.io'
      return JSON.stringify(
        {
          registry,
          repository: parts.join('/'),
          tag: m[2] ?? (m[3] ? null : 'latest'),
          digest: m[3] ?? null
        },
        null,
        2
      )
    }
    case 'retry-schedule': {
      const [delay, factor, cap, n] = s.split(/\s+/).map(Number)
      check(
        delay > 0 &&
          factor >= 1 &&
          cap > 0 &&
          n > 0 &&
          Number.isInteger(n) &&
          n <= 100 &&
          Math.max(delay, factor, cap) < 1e10,
        'Enter positive seconds, factor ≥ 1, cap and 1–100 retries.'
      )
      let total = 0
      return Array.from({ length: n }, (_, i) => {
        const t = Math.min(cap, delay * factor ** i)
        total += t
        return i + 1 + '  +' + t + 's  ' + total + 's total'
      }).join('\n')
    }
    case 'glob': {
      check(r && r.length <= 250, 'Enter a short path pattern.')
      const regex = new RegExp(
        '^' +
          (r.match(/\*\*\/|\*\*|./gu) ?? [])
            .map((part) =>
              part === '**/'
                ? '(?:.*/)?'
                : part === '**'
                  ? '.*'
                  : part === '*'
                    ? '[^/]*'
                    : part === '?'
                      ? '[^/]'
                      : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            )
            .join('') +
          '$'
      )
      return (
        lines.filter((line) => regex.test(line) === (mode === 'Matches')).join('\n') || 'No paths.'
      )
    }
    default: {
      class Tree extends Map<string, Tree> {}
      const root = new Tree()
      for (const line of lines) {
        const parts = line.split(/[\\/]/).filter(Boolean)
        check(parts.length <= 30, 'Use paths up to 30 levels deep.')
        let n = root
        for (const k of parts) {
          if (!n.has(k)) n.set(k, new Tree())
          n = n.get(k)!
        }
      }
      const out: string[] = []
      function print(n: Tree, prefix: string) {
        for (const [i, k] of [...n.keys()].sort().entries()) {
          const last = i === n.size - 1
          out.push(prefix + (last ? '└── ' : '├── ') + k)
          print(n.get(k)!, prefix + (last ? '    ' : '│   '))
        }
      }
      print(root, '')
      return out.join('\n')
    }
  }
}
