import { Database } from 'bun:sqlite'
import type { Source } from '../app/rss/posts'

export const seedPath = '.search/feeds.sqlite'
export type Seed = { rows: Source[]; links: Map<string, string> }

export async function catalogSources() {
  const { categories } = await import('../app/catalog-source')
  return categories
    .find((c) => c.id === 'articles-research')!
    .rows.filter((row) => row.url !== 'https://news.ycombinator.com/front')
    .map(({ url, name, topic }) => ({ url, name, topic }))
}

export function readSeed(path: string): Seed {
  const db = new Database(path, { readonly: true })
  try {
    const links = new Map<string, string>()
    const rows = db
      .query<{ metadata: string; feed: string | null }, []>(
        'SELECT metadata,feed FROM sources ORDER BY position'
      )
      .all()
      .map(({ metadata, feed }) => {
        const row: Source = JSON.parse(metadata)
        if (feed) links.set(row.url, feed)
        return row
      })
    return { rows, links }
  } finally {
    db.close()
  }
}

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
  async function run(concurrency: number, signal?: AbortSignal) {
    const queue = [...groups.values()]
    await Promise.all(
      Array.from({ length: Math.min(queue.length, concurrency) }, async () => {
        while (queue.length && !signal?.aborted) {
          const group = queue.shift()!
          await group.shift()!()
          if (group.length) queue.push(group)
        }
      })
    )
  }
  return { enqueue, run }
}
