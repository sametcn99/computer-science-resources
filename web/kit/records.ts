import { dispatch, requireInput as check, Invalid } from './operation'
type Value = string | number | boolean | null | Value[] | { [key: string]: Value }
export function parse(text: string): Value {
  try {
    return JSON.parse(text, (_, v) => {
      check(
        typeof v !== 'number' ||
          (Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v))),
        'Quote integers beyond the safe range and use finite numbers.'
      )
      return v
    })
  } catch (e) {
    if (e instanceof Invalid) throw e
    throw new Invalid('Enter valid JSON. Check quotes, commas and nesting.')
  }
}
function pretty(value: unknown) {
  return JSON.stringify(value, null, 2)
}
function record(x: Value): x is Record<string, Value> {
  return x !== null && typeof x === 'object' && !Array.isArray(x)
}
// Serialize in sorted order directly. Enumerating a JS object would reorder index-like keys.
function sort(x: Value, k: number, depth = 0): string {
  check(depth <= 100, 'Use a document with at most 100 levels.')
  if (!Array.isArray(x) && !record(x)) return JSON.stringify(x)
  const arr = Array.isArray(x)
  const indent = '  '.repeat(depth)
  const parts = Array.isArray(x)
    ? x.map((v) => sort(v, k, depth + 1))
    : Object.keys(x)
        .sort((a, b) => k * a.localeCompare(b, 'en', { numeric: true }))
        .map((a) => JSON.stringify(a) + ': ' + sort(x[a], k, depth + 1))
  const body = parts.length
    ? '\n' + indent + '  ' + parts.join(',\n' + indent + '  ') + '\n' + indent
    : ''
  check(body.length < 1000000, 'Use a smaller document.')
  return arr ? '[' + body + ']' : '{' + body + '}'
}
function patch(x: Value, y: Value): Value {
  if (!record(y)) return y
  const obj: Record<string, Value> = record(x) ? { ...x } : {}
  for (const [k, v] of Object.entries(y)) {
    if (v === null) delete obj[k]
    else
      Object.defineProperty(obj, k, {
        value: patch(Object.hasOwn(obj, k) ? obj[k] : null, v),
        enumerable: true,
        writable: true,
        configurable: true
      })
  }
  return obj
}
function kind(x: Value) {
  return x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x
}
function infer(x: Value, schema: boolean): unknown {
  if (Array.isArray(x)) {
    const types = new Set(x.map((i) => JSON.stringify(infer(i, schema))))
    const rows = [...types].map((t) => JSON.parse(t))
    if (!schema) return 'Array<' + (rows.join(' | ') || 'unknown') + '>'
    return {
      type: 'array',
      items: rows.length === 1 ? rows[0] : rows.length ? { anyOf: rows } : {}
    }
  }
  if (!record(x)) return schema ? { type: kind(x) } : kind(x)
  const entries = Object.entries(x).map(([k, v]) => [k, infer(v, schema)] as const)
  if (schema)
    return { type: 'object', properties: Object.fromEntries(entries), required: Object.keys(x) }
  return '{ ' + entries.map(([k, v]) => JSON.stringify(k) + ': ' + v).join('; ') + ' }'
}
export const run = dispatch({
  'json-sort': ({ text, mode, options }) => {
    const x = parse(text),
      direction = mode === 'Descending' ? -1 : 1
    if (options?.sort === 'Top level' && record(x))
      return (
        '{\n' +
        Object.keys(x)
          .sort((a, b) => direction * a.localeCompare(b, 'en', { numeric: true }))
          .map((k) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(x[k]))
          .join(',\n') +
        '\n}'
      )
    return sort(x, direction)
  },
  'json-flat': ({ text, options }) => {
    const rows = new Map<string, Value>()
    let size = 0
    function visit(x: Value, path: string) {
      if (x && typeof x === 'object' && Object.keys(x).length) {
        for (const [k, v] of Object.entries(x))
          visit(
            v,
            options?.format === 'Dots'
              ? (path ? path + '.' : '') + k
              : options?.format === 'Brackets'
                ? path + '[' + (Array.isArray(x) ? k : JSON.stringify(k)) + ']'
                : path + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1')
          )
      } else {
        size += path.length
        check(size <= 500000, 'Too many paths. Try a smaller sample.')
        check(!rows.has(path), 'Ambiguous path. Choose Pointer or Brackets.')
        rows.set(path, x)
      }
    }
    visit(parse(text), '')
    return pretty(Object.fromEntries(rows))
  },
  'json-pointer': ({ text, other }) => {
    let x = parse(text)
    check(
      !other || (other.startsWith('/') && !/~(?![01])/.test(other)),
      'Use an empty pointer or begin with /. Escape ~ as ~0 and / as ~1.'
    )
    for (const p of other.split('/').slice(1)) {
      const key = p.replaceAll('~1', '/').replaceAll('~0', '~')
      check(
        x !== null &&
          typeof x === 'object' &&
          Object.hasOwn(x, key) &&
          (!Array.isArray(x) || /^(0|[1-9]\d*)$/.test(key)),
        'Path not found.'
      )
      x = Array.isArray(x) ? x[+key] : x[key]
    }
    return pretty(x)
  },
  'json-merge': ({ text, other }) => pretty(patch(parse(text), parse(other))),
  'json-types': ({ text, options }) => {
    const name = options?.root || 'Root'
    check(/^[A-Za-z_$][\w$]{0,60}$/.test(name), 'Choose a valid root type name.')
    return 'type ' + name + ' = ' + infer(parse(text), false)
  },
  'json-schema': ({ text, options }) => {
    const schema = infer(parse(text), true) as {
      required?: string[]
      items?: { required?: string[] }
    }
    const target = schema.items ?? schema
    if (target.required && options?.optional) {
      const excluded = options.optional.split('\n')
      target.required = target.required.filter((k) => !excluded.includes(k))
    }
    return pretty(schema)
  },
  'json-lines': ({ text, mode }) => {
    if (mode.startsWith('NDJSON'))
      return pretty(
        text
          .split(/\r?\n/)
          .filter((s) => s.trim())
          .map(parse)
      )
    const rows = parse(text)
    check(Array.isArray(rows), 'Enter an array.')
    return rows.map((r) => JSON.stringify(r)).join('\n')
  },
  'json-string': ({ text, mode }) => {
    if (mode === 'Escape') return JSON.stringify(text)
    const s = parse(text)
    check(typeof s === 'string', 'Enter a quoted JSON string.')
    return s
  },
  'json-pick': ({ text, other }) => {
    const rows = parse(text),
      mapping = other.split(',').map((s) => s.trim().split(/\s+as\s+/i))
    check(Array.isArray(rows) && rows.every(record), 'Use an array of objects.')
    check(mapping.length <= 250 && mapping.length * rows.length <= 150000, 'Choose fewer fields.')
    check(
      mapping.every(([k, alias, extra]) => k && alias !== '' && !extra) &&
        new Set(mapping.map(([k, alias]) => alias ?? k)).size === mapping.length,
      'Use unique names or aliases, such as id, fullName as name.'
    )
    return pretty(
      rows.map((r) =>
        Object.fromEntries(
          mapping.filter(([k]) => Object.hasOwn(r, k)).map(([k, alias]) => [alias ?? k, r[k]])
        )
      )
    )
  },
  'json-summary': ({ text }) => {
    const counts = new Map<string, number>()
    let depth = 0,
      keys = 0
    function count(x: Value, d: number) {
      depth = Math.max(d, depth)
      counts.set(kind(x), (counts.get(kind(x)) ?? 0) + 1)
      if (record(x)) keys += Object.keys(x).length
      if (x && typeof x === 'object') for (const v of Object.values(x)) count(v, d + 1)
    }
    count(parse(text), 0)
    return pretty({ depth, keys, values: Object.fromEntries(counts) })
  },
  'json-query': ({ text, options }) => {
    const obj = parse(text)
    check(record(obj), 'Use a flat object.')
    const params = new URLSearchParams()
    let size = 0
    for (const [key, value] of Object.entries(obj))
      for (const [i, v] of (Array.isArray(value) ? value : [value]).entries()) {
        check(v === null || typeof v !== 'object', 'Use a flat object with scalar values or lists.')
        size += key.length + String(v).length
        check(size <= 500000, 'Query too large.')
        params.append(
          key +
            (!Array.isArray(value)
              ? ''
              : options?.format === 'Brackets'
                ? '[]'
                : options?.format === 'Index'
                  ? '[' + i + ']'
                  : ''),
          String(v)
        )
      }
    return params.toString()
  }
})
