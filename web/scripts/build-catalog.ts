import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { serialize, deserialize } from 'node:v8'
import { deepStrictEqual } from 'node:assert'
import { resourceRoot } from '../../data/catalog'

const dir = 'web/.search'
const stampPath = dir + '/inputs.sha256'
const stamp = Bun.file(stampPath)
const binary = dir + '/catalog.zst'
const index = dir + '/resources.sqlite'
const hash = new Bun.CryptoHasher('sha256')
hash.update(JSON.stringify([Bun.version, process.platform, process.arch, resourceRoot]))
const paths = [
  'bun.lock',
  'package.json',
  'web/scripts/build-catalog.ts',
  'web/app/shared.ts',
  'web/app/search-db/build.ts',
  'web/app/search-db/common.ts'
]
const files = new Bun.Glob('**/*')
for (const root of new Set(['data', 'shared', resourceRoot])) {
  if (root === 'data/resources') continue
  for await (const path of files.scan({ cwd: root, onlyFiles: true, dot: true }))
    paths.push(root + '/' + path)
}
for (const path of paths.sort()) {
  const digest = Bun.SHA256.hash(await Bun.file(path).arrayBuffer(), 'hex')
  hash.update(JSON.stringify([path, digest]))
}
const signature = hash.digest('hex') + '\n'
if (
  (await stamp.exists()) &&
  (await stamp.text()) === signature &&
  (await Bun.file(binary).exists()) &&
  (await Bun.file(index).exists())
) {
  console.log('Reused the compiled catalog and search index.')
} else {
  mkdirSync(dir, { recursive: true })
  rmSync(stampPath, { force: true })
  const tmp = mkdtempSync(dir + '/build-')
  try {
    const [catalog, { buildCatalog }] = await Promise.all([
      import('../../shared/catalog'),
      import('../app/search-db/build')
    ])
    const snapshot = Bun.zstdCompressSync(serialize({ ...catalog }), { level: 6 })
    const restored = deserialize(Bun.zstdDecompressSync(snapshot))
    deepStrictEqual(restored, { ...catalog })
    buildCatalog(tmp + '/resources.sqlite').close()
    await Bun.write(tmp + '/catalog.zst', snapshot)
    await Bun.write(tmp + '/inputs.sha256', signature)
    renameSync(tmp + '/resources.sqlite', index)
    renameSync(tmp + '/catalog.zst', binary)
    renameSync(tmp + '/inputs.sha256', stampPath)
    console.log(
      'Compiled',
      catalog.all.length,
      'resources and',
      catalog.pages.size,
      'pages into',
      snapshot.length,
      'bytes plus the search index.'
    )
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
