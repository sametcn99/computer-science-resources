import { expect } from 'bun:test'

const modes = ['development', 'production'] as const
const samples = { development: [] as number[], production: [] as number[] }
const probe = `
  const start = performance.now()
  const { all, pages } = await import('./web/app/catalog')
  console.log(JSON.stringify([performance.now()-start, all.length, pages.size]))
`
let counts: number[] | undefined
// Isolate module caches and alternate the launch order after one warm-up pair.
for (let i = 0; i <= 15; i++) {
  for (const mode of i % 2 ? modes : [...modes].reverse()) {
    const result = Bun.spawnSync([process.execPath, '-e', probe], {
      env: { ...process.env, NODE_ENV: mode, CSBUDDY_CATALOG_DIR: 'web/.search' }
    })
    if (result.exitCode) throw Error(result.stderr.toString())
    const [ms, ...size]: number[] = JSON.parse(result.stdout.toString())
    counts ??= size
    expect(size).toEqual(counts)
    if (i) samples[mode].push(ms)
  }
}
for (const mode of modes) {
  const times = samples[mode].sort((a, b) => a - b)
  console.log(mode, 'median', times[7].toFixed(2), 'ms over', times.length, 'catalog imports')
}
console.log(
  'Catalog artifact',
  Bun.file('web/.search/catalog.zst').size,
  'bytes. Search index',
  Bun.file('web/.search/resources.sqlite').size,
  'bytes.'
)
