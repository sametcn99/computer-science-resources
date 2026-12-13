import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { report } from './report'

test('keep failed boundary cases and zero-sample scenarios visible in partial HTML', async () => {
  const dir = mkdtempSync(tmpdir() + '/csbuddy-report-')
  // Return the first cursor forever. Traversal must stop and retain independent failures.
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(req) {
      if (new URL(req.url).pathname === '/rss/posts.json')
        return Response.json([{ url: 'a' }, { url: 'b' }])
      return Response.json({ rows: [{ url: 'a' }], total: 2, next: 1, version: 'test' })
    }
  })
  try {
    const child = Bun.spawn(
      [
        process.execPath,
        '--no-env-file',
        import.meta.dir + '/edges.ts',
        '--output',
        dir + '/edges.json'
      ],
      {
        env: { SITE_URL: server.url.origin },
        stdout: 'ignore',
        stderr: 'inherit'
      }
    )
    expect(await child.exited).toBe(1)
    const edges = await Bun.file(dir + '/edges.json').json()
    expect(edges.filter((e: { observed: string }) => e.observed === 'cursor 1 → 1')).toHaveLength(3)
    const save = (key: string, data: unknown) =>
      writeFileSync(dir + '/' + key + '.json', JSON.stringify(data))
    save('run', {
      revision: 'test',
      mode: 'smoke',
      steps: [
        { name: 'edges', status: 'failed' },
        { name: 'build', status: 'skipped' }
      ]
    })
    save('agents', {
      rss: { count: 2 },
      catalog: { resources: 1 },
      results: { empty: { time: null } }
    })
    save('details', {
      runs: 1,
      results: [
        { name: 'first.MISS', time: { n: 1, p50: 60, p95: 60, max: 60 } },
        { name: 'repeat.HIT', time: { n: 3, p50: 5, p95: 7, max: 7 } }
      ]
    })
    save('review', { summary: '<script>example</script>', findings: [] })
    report(dir)
    const html = readFileSync(dir + '/report.html', 'utf8')
    expect(html).toContain('cursor 1 → 1')
    expect(html).toContain('agents / empty')
    expect(html).toContain('İlk detay · MISS')
    expect(html).toContain('Aynı detayın tekrarı · HIT')
    expect(html).toContain('skipped')
    expect(html).toContain('&lt;script&gt;example&lt;/script&gt;')
    expect(html).not.toContain('<script>')
  } finally {
    await server.stop(true)
    rmSync(dir, { recursive: true, force: true })
  }
})
