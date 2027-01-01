import { workerFor, type Tool } from '../registry'

export type Artifact = { name: string; blob: Blob }
const suffixes: Partial<Record<Tool, string>> = {
  'json-types': 'ts',
  'json-go': 'go',
  'json-rust': 'rs',
  'json-kotlin': 'kt',
  'json-swift': 'swift',
  'json-java': 'java',
  'json-python': 'py',
  'json-csharp': 'cs',
  'json-graphql': 'graphql',
  'json-zod': 'ts',
  'json-jsdoc': 'js',
  'json-flow': 'js',
  'json-proto': 'proto',
  'json-ddl': 'sql',
  'json-bigquery': 'json',
  'json-dart': 'dart',
  'json-scala': 'scala',
  'calendar-ics': 'ics',
  vcard: 'vcf',
  javascript: 'js',
  typescript: 'ts',
  flow: 'js',
  'html-format': 'html',
  'css-format': 'css',
  'markdown-format': 'md',
  angular: 'html',
  glimmer: 'hbs',
  'csv-ndjson': 'ndjson',
  'csv-table': 'md',
  'csv-html': 'html',
  'csv-xml': 'xml',
  'csv-sql': 'sql',
  'csv-ddl': 'sql',
  'csv-yaml': 'yaml',
  'csv-geo': 'geojson',
  'json-xml': 'xml',
  'svg-placeholder': 'svg',
  'csv-wiki': 'txt',
  'yaml-format': 'yaml',
  'toml-format': 'toml',
  xml: 'xml',
  sql: 'sql'
}
export function extension(id: Tool, mode: string, value: string, table = false) {
  if (mode === 'Validate') return 'txt'
  if (suffixes[id]) return suffixes[id]
  if (['csv', 'tsv', 'yaml', 'toml', 'yaml-toml'].includes(id))
    return mode.split(' to ').at(-1)!.toLowerCase()
  if (workerFor(id) === 'pretty') return id
  if (id === 'csv-delimiter' && mode === 'Tab') return 'tsv'
  if (id === 'json-array-lines' && mode === 'JSON to lines') return 'ndjson'
  if (/^\s*[[{]/.test(value)) {
    try {
      JSON.parse(value)
      return 'json'
    } catch {}
  }
  if (
    /^csv-(?:transpose|sort|filter|select|dedupe|number|slice|join|trim|quotes|redact|clean|melt|fill|rename|math|combine|split-field|sample|blank-columns|stack|explode|delimiter)$/.test(
      id
    )
  )
    return 'csv'
  if (/^(css-|shadow$|border$|variables$|fluid-type$|type-scale$)/.test(id)) return 'css'
  return table ? 'csv' : 'txt'
}
export async function zipArtifacts(items: Artifact[]) {
  if (
    !items.length ||
    items.length > 200 ||
    items.reduce((sum, f) => sum + f.blob.size, 0) > 32_000_000
  )
    throw Error('Choose up to 200 files totalling at most 32 MB.')
  const { zipSync } = await import('fflate')
  const files: Record<string, Uint8Array> = Object.create(null)
  for (const [i, { name, blob }] of items.entries()) {
    const leaf =
      name
        .split(/[/\\]/)
        .at(-1)
        ?.replace(/[^\p{Letter}\p{Number} ._+-]/gu, '_')
        .replace(/^[.\s]+/, '')
        .slice(0, 160) || 'file'
    let entry = leaf
    if (
      Object.hasOwn(files, entry) ||
      entry === 'constructor' ||
      entry === 'prototype' ||
      entry === '__proto__'
    )
      entry = String(i + 1) + '-' + entry
    while (Object.hasOwn(files, entry)) entry = 'copy-' + entry
    files[entry] = new Uint8Array(await blob.arrayBuffer())
  }
  return new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: 'application/zip' })
}
