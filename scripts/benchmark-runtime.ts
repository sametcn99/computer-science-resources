import { GET } from '../web/app/rss/search.json/route'
import { current } from '../shared/rss/publication'

const { count, version } = await current()
if (!count) throw Error('Populate CSBUDDY_STORAGE with the worker or the offline fixture first')
console.log('RSS articles', count, 'version', version)
for (const query of [
  'after=48',
  'q=python',
  'q=javascript',
  'q=the',
  'mode=sources',
  'mode=keys&q=python',
  'mode=initial'
]) {
  const times: number[] = []
  for (let index = 0; index < 320; index++) {
    const request = new Request('http://localhost/rss/search.json?' + query)
    const start = performance.now()
    const response = await GET(request)
    await response.text()
    if (!response.ok) throw Error(query + ' failed')
    if (index >= 20) times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  console.log(query, 'p50', times[149].toFixed(3), 'ms, p95', times[284].toFixed(3), 'ms')
}
if ((await current()).version !== version)
  throw Error('Publication changed during benchmark. Use a stationary test database.')
