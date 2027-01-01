import { mkdirSync, readdirSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  groups,
  identifiers,
  type Group,
  type Notice,
  type Document,
  type License
} from '../app/notices/model'
import { assets } from './build-engines'
import { locked, platformPackages } from './notice-lock'

const root = 'web/.search/notices'
const rows: Notice[] = []
const docs = new Map<string, Document[]>()
const read = (file: string) => readFileSync(file, 'utf8')
const pkg = JSON.parse(read('package.json'))
const platform: Record<string, string> = JSON.parse(read('web/notices/platform.json'))
const versions = platformPackages()
const refresh = 'Run bun web/scripts/refresh-notices.ts and review web/notices/platform.json.'
if (
  [...versions].some(([key]) => !platform[key]) ||
  Object.keys(platform).some((key) => !versions.has(key))
)
  throw Error(refresh)
function add(row: Omit<Notice, 'files'>, texts: Document[]) {
  if (!/^[a-z0-9][a-z0-9_.+-]*$/.test(row.id) || docs.has(row.id) || !row.license)
    throw Error('Check notice ' + row.id)
  docs.set(row.id, texts)
  rows.push({ ...row, files: texts.length })
}

// A package can include third-party licenses inside its distribution directory.
// Never follow symlinks, run package code, or read an unrelated package's files.
function files(dir: string) {
  const texts: Document[] = []
  function walk(sub: string) {
    for (const item of readdirSync(join(dir, sub), { withFileTypes: true })) {
      if (item.name.startsWith('.') || item.name === 'node_modules') continue
      const name = join(sub, item.name)
      if (item.isDirectory()) walk(name)
      else if (
        item.isFile() &&
        /(?:^|[._-])(?:licen[cs]es?|ofl|copying|copyright(?:notice)?|notices?|authors|credits|patents|acknowledg(?:e)?ments|third[-_]party[-_](?:licen[cs]es?|notices?))(?:[-_][\w-]+)?(?:\.(?:txt|md|markdown|rst))?$/i.test(
          item.name
        )
      ) {
        const text = read(join(dir, name))
        if (text.trim() && !text.includes('\0')) texts.push({ name, text })
      }
    }
  }
  walk('')
  return texts.sort(
    (a, b) =>
      a.name.split('/').length - b.name.split('/').length || a.name.localeCompare(b.name, 'en')
  )
}

const git = 'https://github.com/sametcn99/computer-science-resources'
add(
  {
    id: 'csbuddy',
    name: 'CSBuddy',
    group: 'Project',
    version: '',
    license: pkg.license,
    url: git + '/blob/main/LICENSE',
    note: 'The application code and original editorial catalog. Linked articles, publisher names, logos and trademarks remain subject to their owners’ terms.'
  },
  [{ name: 'LICENSE', text: read('LICENSE') }]
)
const bunVersion = pkg.packageManager.split('@')[1]
add(
  {
    id: 'bun',
    name: 'Bun',
    group: 'Project',
    version: bunVersion,
    license: 'MIT',
    url: 'https://github.com/oven-sh/bun/blob/bun-v' + bunVersion + '/LICENSE.md',
    note: 'Build and server runtime. See the upstream credits below for JavaScriptCore, WebKit and the other linked libraries and their separate terms.'
  },
  [{ name: 'LICENSE.md', text: read('web/notices/bun-' + bunVersion + '.LICENSE') }]
)
const icons = read('web/public/brands.svg').match(/Simple Icons ([\d.]+), CC0,/i)
if (!icons) throw Error('Check the attribution in brands.svg.')
add(
  {
    id: 'simple-icons',
    name: 'Simple Icons',
    group: 'Fonts and artwork',
    version: icons[1],
    license: 'CC0-1.0',
    url: 'https://github.com/simple-icons/simple-icons/blob/' + icons[1] + '/LICENSE.md',
    note: 'Brand artwork in the CSBuddy icon sprite. The respective owners retain their trademark rights.'
  },
  []
)
add(
  {
    id: 'csbuddy-display',
    name: 'CSBuddy Display',
    group: 'Fonts and artwork',
    version: '',
    license: pkg.license,
    url: git + '/blob/main/web/public/csbuddy-display.ttf',
    note: 'Six custom glyphs for the CSBuddy wordmark, distributed with the project.'
  },
  []
)
const fontNotice = read('node_modules/@typst-wasm/fonts/dist/NOTICE')
const fontSource =
  'https://www.npmjs.com/package/@typst-wasm/fonts/v/' +
  JSON.parse(read('node_modules/@typst-wasm/fonts/package.json')).version
function fontSection(start: string) {
  const at = fontNotice.indexOf(start),
    end = fontNotice.indexOf('\n=====', at)
  if (at < 0 || end < at) throw Error('Review the supplied font notice for ' + start)
  return fontNotice.slice(at, end)
}
for (const [id, name, license, marker, note] of [
  [
    'libertinus-serif',
    'Libertinus Serif',
    'OFL-1.1',
    'The SIL Open Font License',
    'Regular, bold and italic faces for Typst and SVG rendering.'
  ],
  [
    'new-cm-math',
    'New Computer Modern Math',
    'GUST-1.0',
    'The GUST Font License',
    'NewCMMath-Regular.otf for mathematical notation in Typst.'
  ],
  [
    'dejavu-sans-mono',
    'DejaVu Sans Mono',
    'Bitstream-Vera AND Arev-Fonts',
    'The terms below apply to:',
    'Monospaced type in Typst. Includes the Bitstream, DejaVu and Arev notices.'
  ]
]) {
  add({ id, name, license, version: '', group: 'Fonts and artwork', url: fontSource, note }, [
    { name: 'Font notice', text: fontSection(marker) }
  ])
}

const engines = new Set(
  Object.values(assets)
    .flat()
    .map((file) =>
      file
        .split('/')
        .slice(0, file.startsWith('@') ? 2 : 1)
        .join('/')
    )
)
for (const entry of Object.keys(assets)) {
  for (const [, name] of read('web/engines/' + entry + '.js').matchAll(
    /from ['"](?:\.\.\/\.\.\/node_modules\/)?((?:@[^/]+\/)?[^./'"][^/'"]*)/g
  ))
    engines.add(name)
}
const packages = new Map<string, string>()
const bundled = new Map<string, string>()
const specs = new Set<string>()
for (const [key, [spec, , meta]] of locked()) {
  specs.add(spec)
  const dir = 'node_modules/' + key.match(/@[^/]+\/[^/]+|[^/]+/g)!.join('/node_modules/')
  if (!existsSync(dir + '/package.json')) continue
  const manifest = JSON.parse(read(dir + '/package.json'))
  const found = manifest.name + '@' + manifest.version
  if (found === spec) packages.set(spec, dir)
  else if (meta.bundled) bundled.set(found, dir)
  else throw Error('Install the locked version of ' + key + ' before building notices.')
}
for (const spec of new Set([...specs, ...bundled.keys()])) {
  const at = spec.lastIndexOf('@'),
    name = spec.slice(0, at),
    version = spec.slice(at + 1)
  const dir = packages.get(spec) ?? bundled.get(spec)
  const texts = dir ? files(dir) : []
  const meta = dir ? JSON.parse(read(dir + '/package.json')) : undefined
  const tag = meta?.license ?? meta?.licenses?.[0]?.type
  let license = tag ?? platform[spec],
    note = ''
  if (!dir && !platform[spec])
    throw Error('Missing dependency ' + spec + '. Run bun install --frozen-lockfile. ' + refresh)
  if (dir && platform[spec] && tag !== platform[spec])
    throw Error('Platform metadata differs for ' + spec)
  if (spec === 'khroma@2.1.0' && texts.some((f) => f.text.includes('The MIT License')))
    license = 'MIT'
  if (name === '@typst-wasm/fonts') {
    license = 'Font notices'
    note =
      'The upstream notice covers the full collection. CSBuddy uses Libertinus Serif, New Computer Modern Math and DejaVu Sans Mono.'
  }
  if (name === '@ffmpeg/core')
    note =
      'The package declares GPL-2.0-or-later for the core. Its supplied LICENSE file also contains an MIT notice. Both appear below.'
  if (name === '@fontsource/inter' || name === '@fontsource-variable/inter')
    note = 'Inter type family for the site and social preview images.'
  if (name === 'lucide-react')
    note = 'Interface icons, including the upstream Lucide and Feather attributions.'
  const group: Group = !specs.has(spec)
    ? 'Bundled'
    : versions.has(spec)
      ? 'Platform'
      : name.startsWith('@fontsource') || name === '@typst-wasm/fonts' || name === 'lucide-react'
        ? 'Fonts and artwork'
        : engines.has(name)
          ? 'Tool engines'
          : Object.hasOwn(pkg.dependencies, name) &&
              spec ===
                name + '@' + JSON.parse(read('node_modules/' + name + '/package.json')).version
            ? 'Dependencies'
            : Object.hasOwn(pkg.devDependencies, name) &&
                spec ===
                  name + '@' + JSON.parse(read('node_modules/' + name + '/package.json')).version
              ? 'Development'
              : 'Indirect'
  if (!dir)
    note =
      'This version is in the lockfile for another platform or build variant. The license comes from its exact registry release.'
  if (group === 'Bundled')
    note =
      'Included inside the distributed Tailwind CSS WebAssembly package. The nested version differs from the lockfile.'
  if (!license) throw Error('Missing license for ' + spec)
  add(
    {
      id: 'pkg-' + spec.toLowerCase().replace(/^@/, '').replaceAll('/', '--').replace('@', '-'),
      name,
      version,
      license,
      group,
      note: note || undefined,
      url: 'https://www.npmjs.com/package/' + name + '/v/' + version
    },
    texts
  )
}
const licenses: License[] = []
for (const id of new Set(rows.flatMap((r) => identifiers(r.license)))) {
  if (id === 'GUST-1.0' || id === 'Arev-Fonts' || id === 'Font notices') {
    const name =
      id === 'GUST-1.0'
        ? 'GUST Font License 1.0'
        : id === 'Arev-Fonts'
          ? 'DejaVu and Arev font terms'
          : 'Typst font collection'
    licenses.push({
      id,
      name,
      text:
        id === 'Font notices'
          ? fontNotice
          : fontSection(id === 'GUST-1.0' ? 'The GUST Font License' : 'The terms below apply to:')
    })
    continue
  }
  if (!/^[a-z0-9.-]+$/i.test(id)) throw Error('Review license expression ' + id)
  const { name, licenseText } = JSON.parse(
    read('node_modules/spdx-license-list/licenses/' + id + '.json')
  )
  if (!licenseText?.trim()) throw Error('Missing license text for ' + id)
  licenses.push({ id, name, text: licenseText })
}
licenses.sort((a, b) => a.id.localeCompare(b.id, 'en'))
rows.sort(
  (a, b) =>
    groups.indexOf(a.group) - groups.indexOf(b.group) ||
    a.name.localeCompare(b.name, 'en') ||
    a.version.localeCompare(b.version, 'en', { numeric: true })
)
rmSync(root, { recursive: true, force: true })
mkdirSync(root, { recursive: true })
for (const [id, texts] of docs)
  if (texts.length) writeFileSync(join(root, id + '.json'), JSON.stringify(texts))
writeFileSync(
  join(root, 'index.json'),
  JSON.stringify({ rows, licenses, locked: specs.size, installed: packages.size })
)
console.log(
  'Notices:',
  rows.length,
  'entries,',
  specs.size,
  'locked versions,',
  licenses.length,
  'license references,',
  rows.reduce((n, r) => n + r.files, 0),
  'original files.'
)
