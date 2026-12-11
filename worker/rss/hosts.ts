import type { Source } from '../../shared/rss/posts'

export function singleHost(rows: Source[]) {
  const counts = new Map<string, number>()
  for (const { url } of rows) {
    const host = new URL(url).hostname
    counts.set(host, (counts.get(host) ?? 0) + 1)
  }
  return (url: string) => counts.get(new URL(url).hostname) === 1
}

export function jobsByHost() {
  const groups = new Map<string, (() => Promise<void>)[]>()
  function enqueue(url: string, job: () => Promise<void>) {
    const host = new URL(url).hostname
    const group = groups.get(host) ?? []
    group.push(job)
    groups.set(host, group)
  }
  async function run(concurrency: number) {
    const queue = [...groups.values()]
    await Promise.all(
      Array.from({ length: Math.min(queue.length, concurrency) }, async () => {
        while (queue.length) {
          const group = queue.shift()!
          await group.shift()!()
          if (group.length) queue.push(group)
        }
      })
    )
  }
  return { enqueue, run }
}
