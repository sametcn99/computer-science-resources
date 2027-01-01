import Papa from 'papaparse'
import { table, column } from './tables'
import { requireInput as check, type Operation } from './operation'
import { escapeText } from 'entities'
function header(head: string[]) {
  check(
    head.every((h) => h.trim()) && new Set(head).size === head.length,
    'Use unique, non-empty column headers.'
  )
}
const csv = (rows: string[][]) => Papa.unparse(rows, { newline: '\n' })
export const run: Operation = ({ text, id, other, mode, options }) => {
  const grid = table(text)
  const [h, ...r] = grid
  if (id === 'csv-grid') return JSON.stringify(options?.header === 'Exclude' ? r : grid, null, 2)
  if (id === 'csv-trim') {
    const selection = options?.trimFields?.split('\n')
    return csv(
      grid.map((row) => row.map((s, i) => (!selection || selection.includes(h[i]) ? s.trim() : s)))
    )
  }
  if (id === 'csv-quotes' || id === 'csv-formula')
    return Papa.unparse(grid, {
      quotes: mode === 'Quote all',
      escapeFormulae: id === 'csv-formula' ? /^[\s\p{Cc}]*[=+\-@]|^[\t\r]/u : false
    })
  header(h)
  const n = r.length
  if (id === 'csv-check') return 'Valid CSV\nRecords  ' + n + '\nColumns  ' + h.length
  check(n, 'Include at least one data row.')
  check(n * h.join('').length < 650000, 'Use fewer rows or shorter headers.')
  switch (id) {
    case 'csv-filter': {
      const at = other.indexOf('=')
      check(at > 0, 'Use column=value.')
      const i = column(h, other.slice(0, at))
      return csv([h, ...r.filter((row) => (row[i] === other.slice(at + 1)) === (mode === 'Keep'))])
    }
    case 'csv-select':
    case 'csv-redact': {
      const indices = other.split(/\r?\n/).map((k) => column(h, k)),
        selected = new Set(indices)
      check(selected.size === indices.length, 'Choose each column once.')
      if (id === 'csv-redact') {
        const keep = Number(options?.keep) || 0
        check(Number.isInteger(keep) && keep >= 0 && keep <= 8, 'Keep 0–8 characters.')
        return csv([
          h,
          ...r.map((row) =>
            row.map((v, i) =>
              selected.has(i) ? '[redacted]' + (keep ? [...v].slice(-keep).join('') : '') : v
            )
          )
        ])
      }
      const keep = mode === 'Keep' ? indices : h.map((_, i) => i).filter((i) => !selected.has(i))
      check(keep.length, 'Keep at least one column.')
      return csv(grid.map((row) => keep.map((i) => row[i])))
    }
    case 'csv-dedupe': {
      const seen = new Set<string>(),
        i = other ? column(h, other) : -1
      return csv([
        h,
        ...r.filter((row) => {
          const k = i === -1 ? JSON.stringify(row) : row[i]
          if (seen.has(k)) return false
          seen.add(k)
          return true
        })
      ])
    }
    case 'csv-frequency':
    case 'csv-aggregate': {
      const [key, val] = other.split(/\r?\n/),
        i = column(h, key),
        j = id === 'csv-frequency' ? -1 : column(h, val)
      const groups = new Map<string, { sum: number; count: number }>()
      for (const row of r) {
        const g = groups.get(row[i]) ?? { sum: 0, count: 0 }
        if (j >= 0) {
          g.sum += Number(row[j])
          check(row[j].trim() && Number.isFinite(g.sum), 'Use a numeric value column.')
        }
        g.count++
        groups.set(row[i], g)
      }
      return csv([
        [key, 'count', ...(j < 0 ? [] : ['sum', 'mean'])],
        ...[...groups].map(([k, g]) => [
          k,
          String(g.count),
          ...(j < 0 ? [] : [String(g.sum), String(g.sum / g.count)])
        ])
      ])
    }
    case 'csv-number': {
      const start = Number(other),
        step = Number(options?.step ?? 1)
      check(Number.isInteger(step) && step >= 1 && step <= 20, 'Choose a step from 1 to 20.')
      check(
        other.trim() &&
          Number.isSafeInteger(start) &&
          Number.isSafeInteger(start + n * step) &&
          !h.includes('row_id'),
        'Use a safe integer and reserve the row_id header.'
      )
      return csv([['row_id', ...h], ...r.map((v, i) => [String(start + i * step), ...v])])
    }
    case 'csv-slice': {
      const [a, b] = other.trim().split(/\s+/).map(Number)
      check(
        Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= a && b <= n,
        'Enter valid one-based row bounds.'
      )
      return csv([h, ...r.slice(a - 1, b)])
    }
    case 'csv-merge': {
      const [cols, ...second] = table(other)
      header(cols)
      check(cols.length === h.length, 'Use matching headers.')
      const lookup = new Map(cols.map((k, i) => [k, i]))
      check(
        h.every((k) => lookup.has(k)),
        'Use matching headers.'
      )
      const order = h.map((k) => lookup.get(k)!)
      return csv([...grid, ...second.map((row) => order.map((i) => row[i]))])
    }
    case 'csv-join': {
      const [cols, ...second] = table(other),
        i = column(h, cols[0])
      const names = [...h, ...cols.slice(1)]
      header(names)
      const byKey = new Map(second.map(([k, ...v]) => [k, v]))
      check(byKey.size === second.length, 'Right-side keys must be unique.')
      const out = [names]
      let size = 0
      for (const row of r) {
        const match = byKey.get(row[i])
        if (!match && mode === 'Inner join') continue
        size += cols.length + (match?.join('').length ?? 0)
        check(size <= 500000, 'The join would be too large.')
        out.push(row.concat(match ?? Array(cols.length - 1).fill('')))
      }
      return csv(out)
    }
    case 'csv-clean': {
      const keep = h.map((_, i) => r.some((row) => row[i].trim()))
      check(keep.some(Boolean), 'All columns are empty.')
      return csv(grid.map((row) => row.filter((_, i) => keep[i])))
    }
    case 'csv-ndjson':
      return r
        .map((row) => JSON.stringify(Object.fromEntries(h.map((k, i) => [k, row[i]]))))
        .join('\n')
    case 'csv-melt': {
      const i = column(h, other)
      check(
        h.length > 1 &&
          r.reduce((s, row) => s + row[i].length, 0) * h.length < 400000 &&
          h.length * n < 50000 &&
          h.join('').length * n < 400000,
        'Use 2 or more columns and fewer cells.'
      )
      return csv([
        [other, 'field', 'value'],
        ...r.flatMap((row) => h.flatMap((k, j) => (i === j ? [] : [[row[i], k, row[j]]])))
      ])
    }
    case 'csv-sql': {
      check(
        /^[A-Za-z_]\w{0,62}$/.test(other) && !text.includes('\0'),
        'Use a simple SQL identifier and no null characters.'
      )
      const quote = options?.dialect === 'MySQL' ? String.fromCharCode(96) : '"'
      const columns = h.map((k) => quote + k.replaceAll(quote, quote + quote) + quote).join(', ')
      check(
        (columns.length + other.length + 30) * n < 650000 && !h.some((k) => k.includes('\0')),
        'Use fewer records.'
      )
      return r
        .map(
          (row) =>
            'INSERT INTO ' +
            quote +
            other +
            quote +
            ' (' +
            columns +
            ') VALUES (' +
            row
              .map(
                (v) =>
                  "'" + (quote === '"' ? v : v.replaceAll('\\', '\\\\')).replaceAll("'", "''") + "'"
              )
              .join(', ') +
            ');'
        )
        .join('\n')
    }
    case 'csv-text': {
      const widths = h.map((_, i) => grid.reduce((w, row) => Math.max(w, row[i].length), 0))
      check(
        (widths.reduce((a, b) => a + b, 0) + 2 * h.length) * grid.length < 900000,
        'Table is too wide for aligned text.'
      )
      return grid
        .map((row) =>
          row
            .map((v, i) => v.padEnd(widths[i]))
            .join('  ')
            .trimEnd()
        )
        .join('\n')
    }
    case 'csv-xml': {
      const root = options?.root || 'rows',
        node = options?.node || 'row'
      check(
        [root, node].every((s) => /^[A-Za-z_][\w.-]{0,48}$/.test(s)),
        'Choose valid XML element names.'
      )
      check(
        !/[\p{Cc}]/u.test(text.replace(/[\t\r\n]/g, '')) && n * h.length < 20000,
        'Use valid XML characters and fewer than 20,000 cells.'
      )
      return (
        '<' +
        root +
        '>\n' +
        r
          .map(
            (row) =>
              '  <' +
              node +
              '>' +
              row
                .map(
                  (v, i) =>
                    '<field name="' +
                    escapeText(h[i]).replaceAll('"', '&quot;') +
                    '">' +
                    escapeText(v) +
                    '</field>'
                )
                .join('') +
              '</' +
              node +
              '>'
          )
          .join('\n') +
        '\n</' +
        root +
        '>'
      )
    }
    case 'csv-html': {
      check(n * h.length <= 40000, 'Use fewer than 40,000 cells.')
      const tr = (v: string[], tag: string) =>
        '<tr>' + v.map((s) => '<' + tag + '>' + escapeText(s) + '</' + tag + '>').join('') + '</tr>'
      return (
        '<table>\n' +
        (options?.caption
          ? '<caption>' + escapeText(options.caption.slice(0, 240)) + '</caption>\n'
          : '') +
        '<thead>' +
        tr(h, 'th') +
        '</thead>\n<tbody>\n' +
        r.map((v) => tr(v, 'td')).join('\n') +
        '\n</tbody>\n</table>'
      )
    }
    default:
      throw Error()
  }
}
