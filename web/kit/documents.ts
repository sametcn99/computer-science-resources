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
      // Keep the actual edits visible. Re-serializing here would silently drop
      // duplicate keys and round large numbers before the user could review them.
      const result = jsonrepair(text)
      JSON.parse(result)
      return result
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
  'json-paths': ({ text, options }) => {
    const result: string[] = []
    let chars = 0
    function visit(v: Value, p: string, d: number) {
      check(d < 80 && p.length <= 4096 && chars < 900000, 'Too many paths or levels.')
      if (v && typeof v === 'object' && Object.keys(v).length)
        for (const [k, x] of Object.entries(v)) visit(x, path(p, k), d + 1)
      else {
        if (options?.kind && options.kind !== 'All' && options.kind !== type(v)) return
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
  'json-invert': ({ text, options }) => {
    const pairs = Object.entries(object(text))
    if (options?.conflicts === 'Group') {
      const grouped = new Map<string, string[]>()
      for (const [key, v] of pairs) {
        check(typeof v === 'string', 'Use string values.')
        const list = grouped.get(v) ?? []
        list.push(key)
        grouped.set(v, list)
      }
      return pretty(Object.fromEntries(grouped))
    }
    check(
      pairs.every(([, v]) => typeof v === 'string') &&
        new Set(pairs.map(([, v]) => v)).size === pairs.length,
      'Use unique string values.'
    )
    return pretty(Object.fromEntries(pairs.map(([k, v]) => [v, k])))
  },
  'json-group': group,
  'json-index': group,
  'json-filter': ({ text, other, options }) => {
    const rules = other.split(/\r?\n/).filter((v) => v.trim())
    check(rules.length > 0 && rules.length <= 20, 'Use up to 20 conditions, one per line.')
    const pairs = rules.map((s) => {
      const i = s.indexOf('=')
      check(i > 0, 'Use field=value. Quote string values.')
      return [s.slice(0, i).trim(), canonical(parse(s.slice(i + 1)))] as const
    })
    return pretty(
      rows(text).filter((r) => {
        const matches = ([k, v]: readonly [string, string]) =>
          Object.hasOwn(r, k) && canonical(r[k]) === v
        return options?.match === 'Any' ? pairs.some(matches) : pairs.every(matches)
      })
    )
  },
  'json-order': ({ text, other, mode }) => {
    const r = rows(text)
    const keys = other.split(/\r?\n/).filter(Boolean)
    check(keys.length >= 1 && keys.length <= 12, 'Use one to twelve field names, one per line.')
    for (const k of keys) {
      const t = typeof r[0][k]
      check(
        ['string', 'number'].includes(t) &&
          r.every((v) => Object.hasOwn(v, k) && typeof v[k] === t),
        'Use a field containing only numbers or only strings.'
      )
    }
    return pretty(
      r.sort((a, b) => {
        for (const k of keys) {
          const d =
            typeof a[k] === 'number'
              ? Number(a[k]) - Number(b[k])
              : String(a[k]).localeCompare(String(b[k]), 'en')
          if (d) return mode === 'Ascending' ? d : -d
        }
        return 0
      })
    )
  },
  'json-unique': ({ text, options }) => {
    const field = options?.uniqueKey
    if (!field) return pretty(counts(text).map((r) => r.value))
    const unique = new Map<string, Value>()
    for (const r of rows(text)) {
      check(Object.hasOwn(r, field), 'Every row needs the selected field.')
      const k = canonical(r[field])
      if (!unique.has(k) || options?.retain === 'Last') unique.set(k, r)
    }
    return pretty([...unique.values()])
  },
  'json-enum': ({ text, options }) => {
    const list = counts(text)
    if (options?.frequency !== 'Percent') return pretty(list)
    const sum = list.reduce((s, v) => s + v.count, 0)
    return pretty(list.map((r) => ({ ...r, percent: Number(((100 * r.count) / sum).toFixed(4)) })))
  },
  'json-transpose': ({ text, mode, options }) => {
    if (mode === 'Rows to columns') {
      const r = rows(text),
        keys =
          options?.missing === 'Null'
            ? [...new Set(r.flatMap((x) => Object.keys(x)))]
            : Object.keys(r[0])
      check(keys.length * r.length <= 120000, 'Use a smaller table.')
      if (options?.missing === 'Null')
        return pretty(
          Object.fromEntries(
            keys.map((k) => [k, r.map((row) => (Object.hasOwn(row, k) ? row[k] : null))])
          )
        )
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
  'json-fields': ({ text, options }) => {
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
          {
            present: v.present,
            missing: r.length - v.present,
            percent:
              options?.frequency === 'Percent'
                ? Number(((100 * v.present) / r.length).toFixed(3))
                : undefined,
            types: [...v.types]
          }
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
  'json-array-lines': ({ text, mode, options }) => {
    const blanks = (arr: string[]) =>
      options?.blanks === 'Skip' ? arr.filter((s) => s.trim()) : arr
    if (mode === 'Lines to JSON') return pretty(blanks(text.split(/\r?\n/)))
    const a = array(text)
    check(
      a.every((v) => typeof v === 'string' && !/[\r\n]/.test(v)),
      'Use strings without embedded line breaks.'
    )
    return blanks(a as string[]).join('\n')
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
