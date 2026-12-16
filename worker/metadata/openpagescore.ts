import { signedHeaders } from '../signing'
import { pacer } from '../pacing'
import { z } from 'zod'

const item = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    query: z.string(),
    match: z.enum(['exact', 'parent_domain']),
    openpage_score: z.number().min(0).max(100)
  }),
  z.object({ status: z.enum(['not_found', 'invalid']), query: z.string() })
])
const result = z.object({
  release: z.string().regex(/^cc-main-[a-z0-9-]+$/),
  results: z.array(item)
})
export async function fetchAuthority(domains: string[], signal = AbortSignal.timeout(120000)) {
  const scores = new Map<string, number>()
  const batchSize = 150
  let release: string | undefined
  for (let index = 0; index < domains.length; index += batchSize) {
    const batch = domains.slice(index, index + batchSize)
    const params = new URLSearchParams({ domains: batch.join(',') })
    const url = new URL('https://openpagescore.com/api/v1/bulk?' + params)
    const response = await pacer.request('openpagescore.com', signal, () =>
      fetch(url, {
        headers: signedHeaders(url),
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)])
      })
    )
    if (!response.ok) await response.body?.cancel()
    if (!response.ok) throw Error('OpenPageScore returned HTTP ' + response.status)
    const data = result.parse(await response.json())
    if (
      (release && data.release !== release) ||
      data.results.length !== batch.length ||
      data.results.some((row, i) => row.query !== batch[i])
    )
      throw Error('Inconsistent OpenPageScore response')
    release = data.release
    for (const row of data.results) {
      if (row.status === 'ok' && row.match === 'exact') scores.set(row.query, row.openpage_score)
    }
    // OpenPageScore allows 30 bulk requests per minute.
    if (index + batchSize < domains.length) await Bun.sleep(2400)
  }
  if (!release || !scores.size) throw Error('Empty OpenPageScore snapshot')

  return { release, scores: Object.fromEntries(scores) }
}
