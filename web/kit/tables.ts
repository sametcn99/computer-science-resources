import Papa from 'papaparse'
import { parse } from './records'
import { dispatch, requireInput as check } from './operation'
export function table(text: string, delimiter = ',') {
  const { data, errors } = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: true })
  check(
    !errors.length &&
      data.length &&
      data[0].length &&
      data.every((r) => r.length === data[0].length),
    'Check quotes, delimiters and the number of fields in each row.'
  )
  return data
}
export function column(head: string[], key: string) {
  const i = head.indexOf(key)
  check(i >= 0 && head.lastIndexOf(key) === i, 'Use a unique column name from the first row.')
  return i
}
function convert(text: string, mode: string, delimiter: string) {
  if (mode.startsWith('JSON')) {
    const list = parse(text)
    check(
      Array.isArray(list) &&
        list.length &&
        list.every(
          (r) =>
            r &&
            typeof r === 'object' &&
            !Array.isArray(r) &&
            Object.values(r).every((v) => v === null || typeof v !== 'object')
        ),
      'Use a non-empty array of flat objects.'
    )
    const fields = [...new Set(list.flatMap((r) => Object.keys(r as object)))]
    check(
      fields.length && fields.length * list.length <= 150000,
      'Too many cells or an empty table.'
    )
    return Papa.unparse(
      [
        fields,
        ...(list as Record<string, unknown>[]).map((r) =>
          fields.map((f) => (Object.hasOwn(r, f) ? r[f] : ''))
        )
      ],
      { delimiter }
    )
  }
  const [head, ...rows] = table(text, delimiter)
  check(
    new Set(head).size === head.length && head.every((k) => k.trim()),
    'Use unique, non-empty column names.'
  )
  check(
    head.join('').length * rows.length <= 750000,
    'The headers would make the output too large.'
  )
  return JSON.stringify(
    rows.map((row) => Object.fromEntries(row.map((v, i) => [head[i], v]))),
    null,
    2
  )
}
export const run = dispatch({
  csv: ({ text, mode }) => convert(text, mode, ','),
  tsv: ({ text, mode }) => convert(text, mode, '\t'),
  'csv-delimiter': ({ text, mode }) =>
    Papa.unparse(table(text, ''), {
      delimiter: mode === 'Tab' ? '\t' : mode === 'Pipe' ? '|' : mode === 'Semicolon' ? ';' : ','
    }),
  'csv-table': ({ text }) => {
    const [head, ...rows] = table(text)
    return [head, head.map(() => '---'), ...rows]
      .map(
        (r) =>
          '| ' + r.map((v) => v.replaceAll('|', '\\|').replace(/\r?\n/g, '<br>')).join(' | ') + ' |'
      )
      .join('\n')
  },
  'csv-transpose': ({ text }) => {
    const rows = table(text)
    return Papa.unparse(rows[0].map((_, i) => rows.map((row) => row[i])))
  },
  'csv-stats': ({ text }) => {
    const [head, ...rows] = table(text)
    return [
      rows.length + ' records · ' + head.length + ' columns',
      ...head.map(
        (k, i) =>
          k +
          '   ' +
          new Set(rows.map((r) => r[i])).size +
          ' distinct   ' +
          rows.filter((r) => !r[i]).length +
          ' blank'
      )
    ].join('\n')
  },
  'csv-column': ({ text, other }) => {
    const [head, ...rows] = table(text)
    const i = column(head, other)
    return rows.map((r) => r[i]).join('\n')
  },
  'csv-sort': ({ text, other, mode, options }) => {
    const [head, ...rows] = table(text)
    const i = column(head, other),
      cmp = new Intl.Collator('en', { numeric: options?.sort !== 'Text' })
    return Papa.unparse([
      head,
      ...rows.sort((a, b) => cmp.compare(a[i], b[i]) * (mode === 'Ascending' ? 1 : -1))
    ])
  }
})
