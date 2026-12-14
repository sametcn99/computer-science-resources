import type * as Source from '../../shared/catalog'
export type { Collection } from '../../shared/catalog'

// Bun's structured clone preserves Maps and shared rows across collections and pages.
async function load(): Promise<typeof Source> {
  if (process.env.NODE_ENV !== 'production') return import('../../shared/catalog')
  const { deserialize } = process.getBuiltinModule('node:v8') as typeof import('node:v8')
  const bytes = await Bun.file(
    (process.env.CSBUDDY_CATALOG_DIR ?? '.search') + '/catalog.zst'
  ).bytes()
  return deserialize(Bun.zstdDecompressSync(bytes))
}

export const {
  all,
  catalogOrderId,
  categories,
  detailMetadata,
  legacyPages,
  pages,
  searchTitles,
  sections,
  summaries
} = await load()
