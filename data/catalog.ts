import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

type Named = { name: string; order?: number; searchTitle?: string }
type Category = Named & { description: string; icon: string; label?: string }
type Topic = Named & {
  description?: string
  resources: {
    searchTitle?: string
    name: string
    url: string
    description: string
    summary: string
    price: string
  }[]
}
type CheckFile = (kind: 'category' | 'topic', data: unknown, file: string) => void

export const resourceRoot = join(process.cwd(), 'data', 'resources')

function read<T>(path: string, kind: 'category' | 'topic', check?: CheckFile): T {
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`Cannot read ${path}: ${error}`)
  }
  check?.(kind, value, path)
  return value
}

function checkId(id: string, path: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(id) || id === 'page')
    throw new Error(`Invalid or reserved catalog ID at ${path}`)
}

function byOrder(a: Named & { id: string }, b: Named & { id: string }) {
  return (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id, 'en')
}

// Folder names and topic filenames are the canonical URL segments.
export function readCatalog(check?: CheckFile) {
  const categories = []
  for (const folder of readdirSync(resourceRoot, { withFileTypes: true })) {
    if (folder.name.startsWith('.')) continue
    const id = folder.name
    const path = join(resourceRoot, id)
    if (!folder.isDirectory()) throw new Error(`Expected a category folder at ${path}`)
    checkId(id, path)
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      if (entry.name === 'category.json' && entry.isFile()) continue
      if (entry.name === 'topics' && entry.isDirectory()) continue
      throw new Error(
        `Unexpected entry at ${join(path, entry.name)}. Place topic files in topics/.`
      )
    }
    const info = read<Category>(join(path, 'category.json'), 'category', check)
    const subcategories = []
    for (const file of readdirSync(join(path, 'topics'), { withFileTypes: true })) {
      if (file.name.startsWith('.')) continue
      const filename = join(path, 'topics', file.name)
      if (!file.isFile() || !file.name.endsWith('.json'))
        throw new Error(`Expected a topic JSON file at ${filename}`)
      const topicId = file.name.slice(0, -5)
      checkId(topicId, filename)
      subcategories.push({ ...read<Topic>(filename, 'topic', check), id: topicId })
    }
    if (!subcategories.length) throw new Error(`No topics in ${path}`)
    categories.push({ ...info, id, subcategories: subcategories.sort(byOrder) })
  }
  if (!categories.length) throw new Error(`No categories in ${resourceRoot}`)
  return categories.sort(byOrder)
}
