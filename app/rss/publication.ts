import { readFile } from 'node:fs/promises'
import type { Post } from './posts'

export type Publication = {
  version: string
  previous?: string
  updated: string
  count: number
  initial: Post[]
}
export const directory = process.env.RSS_PUBLIC_DIR ?? '.rss/public'

export async function current(): Promise<Publication> {
  try {
    return JSON.parse(await readFile(directory + '/current.json', 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return { version: 'empty', updated: '', count: 0, initial: [] }
  }
}
