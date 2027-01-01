import Papa from 'papaparse'
import { stringify } from 'yaml'
import { type Operation, requireInput as check } from './operation'
import { parse } from './records'
import { table, column } from './tables'
const encode = (grid: string[][]) =>
  Papa.unparse(grid, {
    newline: '\n',
    escapeFormulae: /^(?:[=@\t\r]|[+-](?!\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$))/
  })
function numeric(v: string) {
  const n = Number(v)
  check(v?.trim() && Number.isFinite(n), 'Use a finite number in each selected cell.')
  return n
}
function headers(h: string[]) {
  check(
    h.length <= 300 && h.every((s) => s.trim()) && new Set(h).size === h.length,
    'Use 1–300 unique nonempty headers.'
  )
}
function read(s: string) {
  const [h, ...rows] = table(s)
  headers(h)
  check(
    rows.length && rows.length * h.join('').length < 2000000,
    'Include data rows and keep headers short.'
  )
  return { h, rows }
}
type Row = Record<string, ReturnType<typeof parse>>
const record = (v: ReturnType<typeof parse>): v is Row =>
  v !== null && !Array.isArray(v) && typeof v === 'object'
export const run: Operation = ({ id, text, mode, other, options }) => {
  if (id === 'fixed-csv') {
    const widths = other
      .trim()
      .split(/[,\s]+/)
      .map((n) => numeric(n))
    check(
      widths.length <= 100 && widths.every((n) => n > 0 && Number.isInteger(n)),
      'Enter positive integer widths.'
    )
    const lines = text.trimEnd().split(/\r?\n/)
    check(lines.length * widths.length <= 100000, 'Use fewer rows or columns.')
    return encode(
      lines.map((s) => {
        let at = 0
        return [
          ...widths.map((n) => {
            const start = at
            at += n
            return s.slice(start, at).trim()
          }),
          s.slice(at).trim()
        ]
      })
    )
  }
  if (id === 'geo-csv') {
    const source = parse(text)
    check(
      record(source) &&
        source.type === 'FeatureCollection' &&
        Array.isArray(source.features) &&
        source.features.length,
      'Use a nonempty point collection.'
    )
    const rows = source.features.map((f) => {
      check(
        record(f) &&
          f.type === 'Feature' &&
          record(f.geometry) &&
          f.geometry.type === 'Point' &&
          Array.isArray(f.geometry.coordinates),
        'Use only Point features.'
      )
      const [lon, lat] = f.geometry.coordinates
      check(
        typeof lon === 'number' &&
          typeof lat === 'number' &&
          Math.abs(lon) <= 180 &&
          Math.abs(lat) <= 90,
        'Check coordinates.'
      )
      const props = record(f.properties) ? f.properties : {}
      check(
        !Object.hasOwn(props, 'lat') && !Object.hasOwn(props, 'lon'),
        'Rename lat and lon properties first.'
      )
      return { lat, lon, ...props } as Row
    })
    const names = [...new Set(rows.flatMap((r) => Object.keys(r)))]
    check(rows.length * names.length < 120000, 'Use fewer properties.')
    return encode([
      names,
      ...rows.map((row) =>
        names.map((k) =>
          !Object.hasOwn(row, k) ? '' : typeof row[k] === 'string' ? row[k] : JSON.stringify(row[k])
        )
      )
    ])
  }
  const { h, rows } = read(text)
  const grid = [h, ...rows]
  const keys = other.split(',').map((k) => k.trim())
  const sep = (
    { Space: ' ', Pipe: '|', Slash: '/', Dash: '-', None: '' } as Record<string, string>
  )[mode]
  const idx = (k: string) => column(h, k)
  switch (id) {
    case 'csv-math':
    case 'csv-combine': {
      const last = keys.pop()!
      headers([...h, last])
      const indices = keys.map(idx)
      check(
        indices.length >= 2 && new Set(indices).size === indices.length,
        'Enter distinct source columns followed by an output name.'
      )
      return encode([
        [...h, last],
        ...rows.map((r) => {
          const cells = indices.map((i) => r[i])
          if (id === 'csv-combine') return [...r, cells.join(sep)]
          check(indices.length === 2, 'Choose two numeric source columns.')
          const [a, b] = cells.map(numeric)
          const result =
            mode === 'Multiply' ? a * b : mode === 'Divide' ? a / b : mode === 'Add' ? a + b : a - b
          check(Number.isFinite(result), 'Check division by zero or numeric overflow.')
          return [...r, String(result)]
        })
      ])
    }
    case 'csv-pivot': {
      check(keys.length === 3, 'Choose row, column and value headers.')
      const [i, j, k] = keys.map(idx),
        columns = [...new Set(rows.map((r) => r[j]))]
      const groups = new Map<string, Map<string, number[]>>()
      for (const row of rows) {
        const cells = groups.get(row[i]) ?? new Map<string, number[]>()
        groups.set(row[i], cells)
        const values = cells.get(row[j]) ?? []
        values.push(mode === 'Count' ? 1 : numeric(row[k]))
        cells.set(row[j], values)
      }
      check(groups.size * columns.length <= 100000, 'Choose fewer groups.')
      headers([h[i], ...columns])
      return encode([
        [h[i], ...columns],
        ...[...groups].map(([key, cells]) => [
          key,
          ...columns.map((c) => {
            const a = cells.get(c)
            if (!a) return ''
            if (mode === 'Min' || mode === 'Max')
              return String(a.reduce((v, n) => (mode === 'Min' ? Math.min(v, n) : Math.max(v, n))))
            return String(a.reduce((v, n) => v + n, 0) / (mode === 'Mean' ? a.length : 1))
          })
        ])
      ])
    }
    case 'csv-fill': {
      let size = 0
      const prior = h.map(() => '')
      if (mode === 'Backward') rows.reverse()
      for (const row of rows)
        for (const [i, v] of row.entries()) {
          if (v.trim()) prior[i] = v
          else row[i] = mode === 'Constant' ? other : prior[i]
          size += row[i].length
          check(size < 900000, 'The result is too large.')
        }
      return encode(grid)
    }
    case 'csv-rename': {
      const map = parse(other)
      check(
        record(map) && Object.keys(map).every((k) => h.includes(k) && typeof map[k] === 'string'),
        'Map current headers to strings in a JSON object.'
      )
      const head = h.map((k) => (Object.hasOwn(map, k) ? String(map[k]) : k))
      headers(head)
      return encode([head, ...rows])
    }
    case 'csv-split-field':
    case 'csv-explode': {
      const i = idx(other)
      let size = 0,
        max = 1
      const parts = rows.map((r) => {
        const a = r[i].split(sep)
        max = Math.max(max, a.length)
        size += (r.join('').length + r.length) * a.length
        return a
      })
      if (id === 'csv-explode') {
        check(size < 900000, 'Too many expanded rows.')
        return encode([h, ...rows.flatMap((r, j) => parts[j].map((v) => r.with(i, v)))])
      }
      check(max <= 100 && rows.length * max < 150000, 'Use fewer columns.')
      const names = Array.from({ length: max }, (_, j) => h[i] + '_' + (j + 1))
      const head = h.toSpliced(i, 1, ...names)
      headers(head)
      return encode([
        head,
        ...rows.map((r, j) => r.toSpliced(i, 1, ...names.map((_, n) => parts[j][n] ?? '')))
      ])
    }
    case 'csv-types':
    case 'csv-ddl': {
      const types = h.map((name, i) => {
        const values = rows.map((r) => r[i]).filter((v) => v.trim())
        const all = (re: RegExp) => values.length && values.every((v) => re.test(v))
        const type = all(/^(true|false)$/i)
          ? 'BOOLEAN'
          : all(/^-?(?:0|[1-9]\d*)$/)
            ? 'NUMERIC'
            : all(/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/)
              ? 'DOUBLE PRECISION'
              : 'TEXT'
        return { name, type, empty: rows.length - values.length }
      })
      if (id === 'csv-types') return JSON.stringify(types, null, 2)
      const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"'
      check(other.trim() && !other.includes('\0'), 'Choose a table name.')
      return (
        'CREATE TABLE ' +
        quote(other) +
        ' (\n' +
        types
          .map((c) => '  ' + quote(c.name) + ' ' + c.type + (c.empty ? '' : ' NOT NULL'))
          .join(',\n') +
        '\n);'
      )
    }
    case 'csv-yaml':
      return stringify(
        rows.map((r) => Object.fromEntries(h.map((key, i) => [key, r[i]]))),
        { indent: options?.indent === '4 spaces' ? 4 : 2 }
      )
    case 'csv-fixed': {
      check(!grid.some((r) => r.some((v) => /[\r\n]/.test(v))), 'Use single-line fields.')
      const widths = h.map((_, i) => grid.reduce((m, r) => Math.max(m, r[i].length), 0))
      check(
        widths.reduce((n, v) => n + v + 1, 0) * grid.length < 950000,
        'Padded table is too large.'
      )
      return grid.map((r) => r.map((v, i) => v.padEnd(widths[i])).join(' ')).join('\n')
    }
    case 'csv-wiki': {
      const cell = (s: string) =>
        '<nowiki>' +
        s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
        '</nowiki>'
      return [
        '{| class="wikitable"',
        '! ' + h.map(cell).join(' !! '),
        ...rows.map((r) => '|-\n| ' + r.map(cell).join(' || ')),
        '|}'
      ].join('\n')
    }
    case 'csv-sample': {
      const n = numeric(other)
      check(Number.isInteger(n) && n > 0 && n <= rows.length, 'Choose a valid number of rows.')
      for (let i = 0; i < n; i++) {
        const j = i + Math.floor(Math.random() * (rows.length - i))
        ;[rows[i], rows[j]] = [rows[j], rows[i]]
      }
      return encode([h, ...rows.slice(0, n)])
    }
    case 'csv-blank-columns': {
      const keep = h.map((_, i) => rows.some((r) => r[i].trim()))
      check(keep.some(Boolean), 'All columns are blank.')
      return encode(grid.map((r) => r.filter((_, i) => keep[i])))
    }
    case 'csv-stack':
    case 'csv-diff': {
      const b = read(other)
      if (id === 'csv-diff') {
        check(JSON.stringify(h) === JSON.stringify(b.h), 'Match the headers in the same order.')
        const map = (r: string[][]) => new Map(r.map((x) => [x[0], x]))
        const left = map(rows),
          right = map(b.rows)
        check(
          left.size === rows.length && right.size === b.rows.length,
          'Use unique first-column keys.'
        )
        return JSON.stringify(
          {
            added: b.rows.filter((r) => !left.has(r[0])),
            removed: rows.filter((r) => !right.has(r[0])),
            changed: rows
              .filter(
                (r) => right.has(r[0]) && JSON.stringify(r) !== JSON.stringify(right.get(r[0]))
              )
              .map((before) => ({ before, after: right.get(before[0]) }))
          },
          null,
          2
        )
      }
      const head = [...new Set([...h, ...b.h])]
      check(head.length * (rows.length + b.rows.length) < 180000, 'Use fewer cells.')
      const align = (a: string[], r: string[][]) => {
        const at = head.map((k) => a.indexOf(k))
        return r.map((row) => at.map((i) => row[i] ?? ''))
      }
      return encode([head, ...align(h, rows), ...align(b.h, b.rows)])
    }
    case 'csv-geo': {
      const [i, j] = keys.map(idx)
      check(keys.length === 2 && i !== j, 'Select latitude and longitude headers.')
      return JSON.stringify(
        {
          type: 'FeatureCollection',
          features: rows.map((r) => {
            const lat = numeric(r[i]),
              lon = numeric(r[j])
            check(
              Math.abs(lat) <= 90 && Math.abs(lon) <= 180,
              'Check the latitude and longitude ranges.'
            )
            return {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [lon, lat] },
              properties: Object.fromEntries(
                h.flatMap((k, n) => (n === i || n === j ? [] : [[k, r[n]]]))
              )
            }
          })
        },
        null,
        2
      )
    }
    default: {
      check(h.length <= 40 && rows.length >= 2, 'Use 2 or more rows and at most 40 columns.')
      const norm = h.map((_, i) => {
        const values = rows.map((r) => numeric(r[i]))
        const mean = values.reduce((a, b) => a + b, 0) / values.length
        const centered = values.map((n) => n - mean)
        const magnitude = Math.sqrt(centered.reduce((a, n) => a + n * n, 0))
        check(magnitude > 0 && Number.isFinite(magnitude), 'Use varying numbers in every column.')
        return centered.map((n) => n / magnitude)
      })
      return Papa.unparse([
        ['', ...h],
        ...norm.map((a, i) => [
          h[i],
          ...norm.map((b) => a.reduce((sum, n, j) => sum + n * b[j], 0).toFixed(6))
        ])
      ])
    }
  }
}
