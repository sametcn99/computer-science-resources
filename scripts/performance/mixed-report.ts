import { summary } from './common'
const [file, metrics] = Bun.argv.slice(2)
if (!file) throw Error('Pass mixed.json and optionally a server metrics JSONL file')
const { started, finished, before, after, orders, errors, results } = await Bun.file(file).json()
if (!Number.isFinite(finished - started) || finished <= started)
  throw Error('Expected a mixed traffic run')
console.log('# Mixed traffic\n')
console.log('Elapsed seconds', ((finished - started) / 1000).toFixed(1))
console.log('\nPublication changed', JSON.stringify(before) !== JSON.stringify(after))
console.log('\nOrder index', JSON.stringify(orders), '\n\nErrors', JSON.stringify(errors))
console.log(
  '\n| Route | Requests | p50 ms | p75 ms | p95 ms | Max ms |\n| --- | --- | --- | --- | --- | --- |'
)
for (const [route, result] of Object.entries(results) as [string, { samples: number[] }][]) {
  const sorted = result.samples.toSorted((a, b) => a - b)
  const { n, p50, p95, max } = summary(sorted)
  console.log(
    '| `' +
      route +
      '` | ' +
      n +
      ' | ' +
      [p50, sorted[Math.ceil(n * 0.75) - 1], p95, max].map((t) => t.toFixed(2)).join(' | ') +
      ' |'
  )
}
if (metrics) {
  const rows = (await Bun.file(metrics).text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
    .filter((row) => row.timestamp >= started && row.timestamp <= finished)
  console.log('\n| Metric | n | p50 | p95 | Max |\n| --- | --- | --- | --- | --- |')
  for (const key of ['cpuCores', 'rss', 'heapUsed', 'maxTimerDrift']) {
    const { n, p50, p95, max } = summary(rows.map((row) => row[key]))
    console.log(
      '| ' + key + ' | ' + n + ' | ' + [p50, p95, max].map((n) => n.toFixed(3)).join(' | ') + ' |'
    )
  }
}
