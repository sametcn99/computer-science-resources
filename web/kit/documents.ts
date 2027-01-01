import { jsonrepair } from 'jsonrepair'
import { parse } from './records'
import { dispatch, requireInput as check, Invalid, type Input } from './operation'
type Value = ReturnType<typeof parse>
const pretty = (x: unknown) => JSON.stringify(x, null, 2)
const obj = (x: Value): x is Record<string, Value> =>
  !!x && typeof x === 'object' && !Array.isArray(x)
const type = (x: Value) => (x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x)
const array = (s: string) => {
  const x = parse(s)
  check(Array.isArray(x), 'Use a JSON array.')
  return x
}
const object = (s: string) => {
  const x = parse(s)
  check(obj(x), 'Use a JSON object.')
  return x
}
function rows(text: string) {
  const v = array(text)
  check(v.length && v.every(obj), 'Enter an array of records.')
  return v
}
function canonical(x: Value): string {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']'
  if (obj(x))
    return (
      '{' +
      Object.keys(x)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(x[k]))
        .join(',') +
      '}'
    )
  return JSON.stringify(x)
}
const path = (s: string, k: string) => s + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1')
function walk(
  x: Value,
  key: (s: string) => string,
  keep: (v: Value) => boolean = () => true,
  reverse = false,
  d = 0
): Value {
  check(d < 90, 'Use fewer than 90 levels.')
  const visit = (v: Value) => walk(v, key, keep, reverse, d + 1)
  if (Array.isArray(x)) {
    const a = x.map(visit).filter(keep)
    return reverse ? a.reverse() : a
  }
  if (!obj(x)) return x
  const pairs = Object.entries(x)
    .map(([k, v]) => [key(k), visit(v)] as const)
    .filter(([, v]) => keep(v))
  const result = Object.fromEntries(pairs)
  check(Object.keys(result).length === pairs.length, 'Two keys would become identical.')
  return result
}
function group({ text, other, id }: Input) {
  const m = new Map<string, Value[]>()
  for (const row of rows(text)) {
    check(
      Object.hasOwn(row, other) && ['string', 'number'].includes(typeof row[other]),
      'Each record needs this field as text or a number.'
    )
    const k = String(row[other])
    const list = m.get(k) ?? []
    if (id === 'json-index') check(!list.length, 'Index field must be unique.')
    list.push(row)
    m.set(k, list)
  }
  return pretty(Object.fromEntries([...m].map(([k, v]) => [k, id === 'json-index' ? v[0] : v])))
}
function counts(text: string) {
  const m = new Map<string, { value: Value; count: number }>()
  for (const v of array(text)) {
    const k = canonical(v)
    const e = m.get(k) ?? { value: v, count: 0 }
    e.count++
    m.set(k, e)
  }
  return [...m.values()]
}
export const run = dispatch({
  'json-repair': ({ text }) => {
    try {
      return pretty(parse(jsonrepair(text)))
    } catch {
      throw new Invalid('Cannot safely repair this sample. Check its structure and numbers.')
    }
  },
  'json-diff': ({ text, other }) => {
    const result: object[] = []
    function diff(a: Value, b: Value, p: string, d: number) {
      check(d < 80 && p.length < 4096, 'Use a shallower document.')
      if (obj(a) && obj(b)) {
        for (const k of Object.keys(a))
          if (!Object.hasOwn(b, k)) result.push({ op: 'remove', path: path(p, k) })
        for (const k of Object.keys(b)) {
          if (Object.hasOwn(a, k)) diff(a[k], b[k], path(p, k), d + 1)
          else result.push({ op: 'add', path: path(p, k), value: b[k] })
        }
      } else if (canonical(a) !== canonical(b)) result.push({ op: 'replace', path: p, value: b })
    }
    diff(parse(text), parse(other), '', 0)
    return pretty(result)
  },
  'json-key-case': ({ text, mode }) =>
    pretty(
      walk(parse(text), (k) => {
        const words = k
          .replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2')
          .toLowerCase()
          .match(/[\p{L}\p{N}]+/gu)
        if (!words) return k
        return mode === 'snake_case' || mode === 'kebab-case'
          ? words.join(mode === 'snake_case' ? '_' : '-')
          : words
              .map((w, i) =>
                i || mode === 'PascalCase' ? w.slice(0, 1).toUpperCase() + w.slice(1) : w
              )
              .join('')
      })
    ),
  'json-paths': ({ text }) => {
    const result: string[] = []
    let chars = 0
    function visit(v: Value, p: string, d: number) {
      check(d < 80 && p.length <= 4096 && chars < 900000, 'Too many paths or levels.')
      if (v && typeof v === 'object' && Object.keys(v).length)
        for (const [k, x] of Object.entries(v)) visit(x, path(p, k), d + 1)
      else {
        const s = JSON.stringify(p) + '   ' + type(v) + '   ' + JSON.stringify(v)
        chars += s.length
        result.push(s)
      }
    }
    visit(parse(text), '', 0)
    return result.join('\n')
  },
  'json-clean': ({ text, mode }) =>
    pretty(
      walk(
        parse(text),
        (k) => k,
        (v) =>
          v !== null &&
          (mode === 'Drop nulls' ||
            (v !== '' && (typeof v !== 'object' || Object.keys(v).length > 0)))
      )
    ),
  'json-invert': ({ text }) => {
    const pairs = Object.entries(object(text))
    check(
      pairs.every(([, v]) => typeof v === 'string') &&
        new Set(pairs.map(([, v]) => v)).size === pairs.length,
      'Use unique string values.'
    )
    return pretty(Object.fromEntries(pairs.map(([k, v]) => [v, k])))
  },
  'json-group': group,
  'json-index': group,
  'json-filter': ({ text, other }) => {
    const i = other.indexOf('=')
    check(i > 0, 'Use field=value. Quote string values.')
    const key = other.slice(0, i).trim(),
      v = canonical(parse(other.slice(i + 1)))
    return pretty(rows(text).filter((r) => Object.hasOwn(r, key) && canonical(r[key]) === v))
  },
  'json-order': ({ text, other, mode }) => {
    const r = rows(text)
    const t = typeof r[0][other]
    check(
      ['string', 'number'].includes(t) &&
        r.every((v) => Object.hasOwn(v, other) && typeof v[other] === t),
      'Use a field containing only numbers or only strings.'
    )
    return pretty(
      r.sort(
        (a, b) =>
          (mode === 'Ascending' ? 1 : -1) *
          (t === 'number'
            ? Number(a[other]) - Number(b[other])
            : String(a[other]).localeCompare(String(b[other]), 'en'))
      )
    )
  },
  'json-unique': ({ text }) => pretty(counts(text).map((r) => r.value)),
  'json-enum': ({ text }) => pretty(counts(text)),
  'json-transpose': ({ text, mode }) => {
    if (mode === 'Rows to columns') {
      const r = rows(text),
        keys = Object.keys(r[0])
      check(
        keys.length &&
          r.every(
            (v) => Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k))
          ),
        'Each row needs identical keys.'
      )
      return pretty(Object.fromEntries(keys.map((k) => [k, r.map((v) => v[k])])))
    }
    const pairs = Object.entries(object(text))
    const first = pairs[0]?.[1]
    check(
      Array.isArray(first) && pairs.every(([, v]) => Array.isArray(v) && v.length === first.length),
      'Use arrays of equal length.'
    )
    return pretty(
      first.map((_, i) => Object.fromEntries(pairs.map(([k, v]) => [k, (v as Value[])[i]])))
    )
  },
  'json-fields': ({ text }) => {
    const r = rows(text),
      map = new Map<string, { present: number; types: Set<string> }>()
    for (const row of r)
      for (const [k, v] of Object.entries(row)) {
        const a = map.get(k) ?? { present: 0, types: new Set<string>() }
        a.present++
        a.types.add(type(v))
        map.set(k, a)
      }
    return pretty(
      Object.fromEntries(
        [...map].map(([k, v]) => [
          k,
          { present: v.present, missing: r.length - v.present, types: [...v.types] }
        ])
      )
    )
  },
  'json-chunks': ({ text, other }) => {
    const r = array(text),
      n = Number(other)
    check(Number.isSafeInteger(n) && n > 0, 'Use a positive batch size.')
    return pretty(
      Array.from({ length: Math.ceil(r.length / n) }, (_, i) => r.slice(i * n, (i + 1) * n))
    )
  },
  'json-array-lines': ({ text, mode }) => {
    if (mode === 'Lines to JSON') return pretty(text.split(/\r?\n/))
    const a = array(text)
    check(
      a.every((v) => typeof v === 'string' && !/[\r\n]/.test(v)),
      'Use strings without embedded line breaks.'
    )
    return a.join('\n')
  },
  'json-rename': ({ text, other }) => {
    const m = object(other)
    check(
      Object.values(m).every((v) => typeof v === 'string'),
      'Map old keys to new string names.'
    )
    return pretty(walk(parse(text), (k) => (Object.hasOwn(m, k) ? String(m[k]) : k)))
  },
  'json-reverse': ({ text, mode }) =>
    pretty(
      mode === 'Top level'
        ? array(text).reverse()
        : walk(
            array(text),
            (k) => k,
            () => true,
            true
          )
    ),
  'json-pluck': ({ text, other }) => {
    const out: Value[] = []
    function find(x: Value, d: number) {
      check(d < 80, 'Use fewer levels.')
      if (x && typeof x === 'object')
        for (const [k, v] of Object.entries(x)) {
          if (k === other) out.push(v)
          find(v, d + 1)
        }
    }
    find(parse(text), 0)
    return pretty(out)
  },
  'json-entries': ({ text, mode }) => {
    if (mode === 'Object to pairs') return pretty(Object.entries(object(text)))
    const a = array(text)
    check(
      a.every(
        (x): x is [string, Value] => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string'
      ) && new Set(a.map((v) => v[0])).size === a.length,
      'Use pairs with unique string keys.'
    )
    return pretty(Object.fromEntries(a))
  }
})
