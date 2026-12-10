import type * as Source from './catalog-source'
export type { Collection } from './catalog-source'

// Bun's structured clone preserves Maps and shared rows across collections and pages.
async function load(): Promise<typeof Source> {
  if (process.env.NODE_ENV !== 'production') return import('./catalog-source')
  const { deserialize } = process.getBuiltinModule('node:v8') as typeof import('node:v8')
  const bytes = await Bun.file('.search/catalog.zst').bytes()
  return deserialize(Bun.zstdDecompressSync(bytes))
}

export const { all, categories, pages, previews, searchTitles, sections, summaries } = await load()
