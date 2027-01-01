import type { Catalog } from './model'
const root = (process.env.CSBUDDY_CATALOG_DIR ?? '.search') + '/notices/'
let data: Promise<Catalog> | undefined
export function catalog(): Promise<Catalog> {
  data ??= Bun.file(root + 'index.json').json() as Promise<Catalog>
  return data
}
export function originals(id: string) {
  return Bun.file(root + id + '.json').json()
}
