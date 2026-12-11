import { cpus } from 'node:os'
import { readOptions } from '../cli-options'

export function options(suite: string, defaults: number, extra: string[] = []) {
  const { values, positionals } = readOptions(['--runs', '--output', ...extra])
  if (positionals.length) throw Error('Unexpected argument ' + positionals[0])
  const runs = Number(values.get('--runs') ?? defaults)
  if (!Number.isSafeInteger(runs) || runs < 1) throw Error('Expected a positive run count')
  const url = new URL(Bun.env.SITE_URL ?? 'http://127.0.0.1:3000')
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !['http:', 'https:'].includes(url.protocol)
  )
    throw Error('Use a local production server')
  const output = values.get('--output') ?? '.performance/' + suite + '.json'
  return { runs, values, base: url.origin, output }
}

export async function snapshot(base: string) {
  async function get(path: string) {
    const response = await fetch(base + path, {
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    })
    if (!response.ok) throw Error(path + ' ' + response.status)
    return response.json()
  }
  const catalog = await get('/api/v1/stats')
  const rss = await get('/rss/meta.json')
  const rank = (await get('/collection-search.json?mode=ranking')).version
  if (rss.count < 48) throw Error('Use a stationary RSS fixture with at least 48 posts')
  return { catalog, rss, rank }
}

export function summary(samples: number[]) {
  if (!samples.length || !samples.every(Number.isFinite))
    throw Error('Expected finite measurements')
  const sorted = samples.toSorted((a, b) => a - b)
  const n = sorted.length
  return {
    n,
    p50: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    p95: sorted[Math.ceil(n * 0.95) - 1],
    max: sorted[n - 1]
  }
}

export async function save(
  output: string,
  base: string,
  before: Awaited<ReturnType<typeof snapshot>>,
  data: object
) {
  const after = await snapshot(base)
  if (JSON.stringify(before) !== JSON.stringify(after)) throw Error('Dataset changed during run')
  const report = {
    finished: new Date().toISOString(),
    base,
    bun: Bun.version,
    processor: cpus()[0]?.model,
    ...before,
    ...data
  }
  await Bun.write(output, JSON.stringify(report, null, 2) + '\n')
  console.log(output)
}
