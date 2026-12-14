import { prices, type ResourceMetadata } from '../shared/resources'

type Named = { name: string; order?: number; searchTitle?: string }
type Category = Named & { description: string; icon: string; label?: string }
type Topic = Named & {
  description?: string
  resources: (ResourceMetadata & {
    searchTitle?: string
    name: string
    url: string
    addedAt: string
    accessCheck?: import('../shared/resources').AccessCheck
    exercise?: string
    description: string
    summary: string
    price: string
  })[]
}
type Leaf = Topic & { id: string }
type CatalogTopic = Leaf & { subtopics?: Leaf[] }
type FileKind = 'category' | 'topic' | 'group'
type CheckFile = (kind: FileKind, data: unknown, file: string) => void

export const resourceRoot = process.env.CSBUDDY_RESOURCE_ROOT ?? 'data/resources'
const entries = new Bun.Glob('*')
const directories = new Bun.Glob('*/')

function scan(cwd: string, glob: Bun.Glob, onlyFiles = false) {
  return glob.scan({ cwd, onlyFiles })
}

async function read<T>(path: string, kind: FileKind, check?: CheckFile): Promise<T> {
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

// Distribute the first page across subjects while retaining order within each file.
export function interleave<T>(groups: T[][]) {
  const rows: T[] = []
  for (let i = 0, count = Math.max(...groups.map((g) => g.length)); i < count; i++)
    for (const group of groups) if (i < group.length) rows.push(group[i])
  return rows
}

async function readTopic(path: string, name: string, check?: CheckFile): Promise<Leaf> {
  const file = path + '/' + name
  if (!name.endsWith('.json')) throw new Error('Expected a topic JSON file at ' + file)
  const id = name.slice(0, -5)
  checkId(id, file)
  return { ...(await read<Topic>(file, 'topic', check)), id }
}

async function readGroup(path: string, id: string, check?: CheckFile): Promise<CatalogTopic> {
  checkId(id, path)
  const info = await read<Omit<Topic, 'resources'>>(path + '/index.json', 'group', check)
  const subtopics: Leaf[] = []
  const urls = new Set<string>()
  for await (const name of scan(path, entries)) {
    if (name === 'index.json') continue
    const child = await readTopic(path, name, check)
    if (prices.some((price) => price === child.id))
      throw Error('Reserved price path at ' + path + '/' + name)
    for (const row of child.resources) {
      const url = row.url.replace(/\/$/, '')
      if (urls.has(url)) throw Error('Duplicate URL in ' + path + ': ' + url)
      urls.add(url)
    }
    subtopics.push(child)
  }
  if (!subtopics.length) throw Error('No subtopics in ' + path)
  subtopics.sort(byOrder)
  return { ...info, id, subtopics, resources: interleave(subtopics.map((t) => t.resources)) }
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
    const groups = new Set(await Array.fromAsync(scan(topicsPath, directories)))
    const subcategories: CatalogTopic[] = []
    for await (const name of scan(topicsPath, entries)) {
      const topic = groups.has(name)
        ? await readGroup(topicsPath + '/' + name, name, check)
        : await readTopic(topicsPath, name, check)
      if (subcategories.some((t) => t.id === topic.id))
        throw Error('Duplicate topic ID at ' + topicsPath + '/' + topic.id)
      subcategories.push(topic)
    }
    if (!subcategories.length) throw new Error(`No topics in ${path}`)
    categories.push({ ...info, id, subcategories: subcategories.sort(byOrder) })
  }
  if (!categories.length) throw new Error(`No categories in ${resourceRoot}`)
  return categories.sort(byOrder)
}
