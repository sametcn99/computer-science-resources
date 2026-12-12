type Named = { name: string; order?: number; searchTitle?: string }
type Category = Named & { description: string; icon: string; label?: string }
type Topic = Named & {
  description?: string
  resources: {
    searchTitle?: string
    name: string
    url: string
    addedAt: string
    accessCheck?: import('../shared/resources').AccessCheck
    exercise?: string
    feedUrl?: string
    description: string
    summary: string
    price: string
  }[]
}
type CheckFile = (kind: 'category' | 'topic', data: unknown, file: string) => void

export const resourceRoot = process.env.CSBUDDY_RESOURCE_ROOT ?? 'data/resources'
const entries = new Bun.Glob('*')
const directories = new Bun.Glob('*/')

function scan(cwd: string, glob: Bun.Glob, onlyFiles = false) {
  return glob.scan({ cwd, onlyFiles })
}

async function read<T>(path: string, kind: 'category' | 'topic', check?: CheckFile): Promise<T> {
  let value: unknown
  try {
    value = await Bun.file(path).json()
  } catch (error) {
    throw new Error(`Cannot read ${path}: ${error}`)
  }
  check?.(kind, value, path)
  return value as T
}

function checkId(id: string, path: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(id) || id === 'page')
    throw new Error(`Invalid or reserved catalog ID at ${path}`)
}

function byOrder(a: Named & { id: string }, b: Named & { id: string }) {
  return (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id, 'en')
}

// Folder names and topic filenames are the canonical URL segments.
export async function readCatalog(check?: CheckFile) {
  const categories = []
  const folders = new Set(await Array.fromAsync(scan(resourceRoot, directories)))
  for await (const id of scan(resourceRoot, entries)) {
    const path = `${resourceRoot}/${id}`
    if (!folders.has(id)) throw new Error(`Expected a category folder at ${path}`)
    checkId(id, path)
    const [files, subfolders] = await Promise.all([
      Array.fromAsync(scan(path, entries, true)),
      Array.fromAsync(scan(path, directories))
    ])
    for await (const name of scan(path, entries)) {
      if (name === 'category.json' && files.includes(name)) continue
      if (name === 'topics' && subfolders.includes(name)) continue
      throw new Error(`Unexpected entry at ${path}/${name}. Place topic files in topics/.`)
    }
    const info = await read<Category>(`${path}/category.json`, 'category', check)
    const topicsPath = `${path}/topics`
    const topicFiles = new Set(await Array.fromAsync(scan(topicsPath, entries, true)))
    const subcategories = []
    for await (const name of scan(topicsPath, entries)) {
      const filename = `${topicsPath}/${name}`
      if (!topicFiles.has(name) || !name.endsWith('.json'))
        throw new Error(`Expected a topic JSON file at ${filename}`)
      const topicId = name.slice(0, -5)
      checkId(topicId, filename)
      subcategories.push({ ...(await read<Topic>(filename, 'topic', check)), id: topicId })
    }
    if (!subcategories.length) throw new Error(`No topics in ${path}`)
    categories.push({ ...info, id, subcategories: subcategories.sort(byOrder) })
  }
  if (!categories.length) throw new Error(`No categories in ${resourceRoot}`)
  return categories.sort(byOrder)
}
