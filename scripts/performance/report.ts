import { readOptions } from '../cli-options'

type Result = {
  time: { n: number; p50: number; p95: number; max: number } | null
  headers?: { p50: number }
  width?: number
  perSecond?: number
  bytes?: number | { p50: number }
  transfer?: { p50: number }
  requests?: { p50: number }
  long?: { p50: number }
  samples: { calls?: number; bytes?: number }[]
}
type Report = {
  base: string
  rank: string | null
  catalog: { resources: number }
  rss: { count: number; version: string }
  publisher?: string
  profile?: string
  latency?: number
  concurrency?: number
  chromium?: string
  results: Record<string, Result>
}
const { values, positionals } = readOptions(['--baseline'])
if (positionals.length !== 1) throw Error('Pass a services, journeys, native or agents JSON file')
async function read(file: string): Promise<Report> {
  const data = await Bun.file(file).json()
  if (!data.results || Array.isArray(data.results) || !data.rss)
    throw Error('Unsupported benchmark report')
  return data
}
const report = await read(positionals[0])
const base = values.get('--baseline')
const previous = base ? await read(base) : undefined
if (
  previous &&
  (previous.profile !== report.profile ||
    (previous.publisher ?? 'The New Stack') !== (report.publisher ?? 'The New Stack') ||
    previous.latency !== report.latency ||
    previous.chromium !== report.chromium ||
    previous.rank !== report.rank ||
    previous.rss.version !== report.rss.version ||
    previous.catalog.resources !== report.catalog.resources ||
    previous.concurrency !== report.concurrency ||
    Object.keys(previous.results).some((name) => !Object.hasOwn(report.results, name)))
)
  throw Error('Compare the same workload, browser, profile and publication')
function line(...cells: (number | string | undefined)[]) {
  console.log(
    '| ' +
      cells
        .map((n) => (typeof n === 'number' ? (Number.isInteger(n) ? n : n.toFixed(2)) : (n ?? '—')))
        .join(' | ') +
      ' |'
  )
}
const columns = report.profile
  ? ['fetch', 'body B', 'transfer B', 'long ms']
  : report.concurrency
    ? ['headers ms', 'body B', 'parallel', 'ops/s']
    : ['calls', 'body B']
const titles = [
  'case',
  'n',
  'p50 ms',
  'p95 ms',
  'max ms',
  ...columns,
  ...(previous ? ['Δ p50 %', 'Δ p95 %'] : [])
]
line(...titles)
line(...titles.map(() => '---'))
for (const [name, r] of Object.entries(report.results)) {
  const old = previous?.results[name]?.time
  const delta = (k: 'p50' | 'p95') =>
    r.time && old?.[k] ? (r.time[k] / old[k] - 1) * 100 : undefined
  const bytes = typeof r.bytes === 'number' ? r.bytes : r.bytes?.p50
  const extras = report.profile
    ? [r.requests?.p50, bytes, r.transfer?.p50, r.long?.p50]
    : report.concurrency
      ? [r.headers?.p50, bytes, r.width, r.perSecond]
      : [r.samples[0]?.calls, r.samples[0]?.bytes]
  line(
    '`' + name.replaceAll('|', '\\|') + '`',
    r.time?.n ?? 0,
    r.time?.p50,
    r.time?.p95,
    r.time?.max,
    ...extras,
    ...(previous ? [delta('p50'), delta('p95')] : [])
  )
}
