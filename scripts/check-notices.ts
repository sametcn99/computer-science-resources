import { strict as assert } from 'node:assert'
import { decodeHTML } from 'entities'
import { locked } from '../web/scripts/notice-lock'
import { identifiers, licensePath, type Catalog, type Document } from '../web/app/notices/model'

const folder = 'web/.search/notices/'
const { licenses, rows }: Catalog = await Bun.file(folder + 'index.json').json()
const versions = new Set(
  rows.filter((r) => r.id.startsWith('pkg-')).map((r) => r.name + '@' + r.version)
)
for (const [, [spec]] of locked()) assert(versions.has(spec), 'Missing locked package ' + spec)
const app = 'web/.next/server/app'
const html = await Bun.file(app + '/notices.html').text()
const paths = new Set(Array.from(html.matchAll(/href="(\/notices\/[^"]+)"/g), (m) => m[1]))
assert.equal(paths.size, rows.length + licenses.length)
const labels = new Set(licenses.map((l) => l.id))
let originals = 0
async function verify(path: string, files: Document[]) {
  assert(paths.has(path), 'Not linked on /notices: ' + path)
  const page = await Bun.file(app + path + '.html').text()
  // HTML parsers discard a single leading line feed immediately after a pre tag.
  const sections = Array.from(page.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g), (m) =>
    decodeHTML(m[1].replace(/^\n/, ''))
  )
  assert.equal(sections.length, files.length, path)
  files.forEach(({ name, text }, i) => {
    assert(text.trim() && sections[i] === text, 'Check license text for ' + path + ' / ' + name)
  })
  return page
}
for (const { id, text } of licenses) await verify(licensePath(id), [{ name: id, text }])
for (const row of rows) {
  const files: Document[] = row.files ? await Bun.file(folder + row.id + '.json').json() : []
  assert.equal(files.length, row.files)
  originals += files.length
  const page = await verify('/notices/' + row.id, files)
  if (row.id === 'csbuddy') assert.equal(files[0].text, await Bun.file('LICENSE').text())
  for (const id of identifiers(row.license)) {
    assert(labels.has(id), 'Missing license ' + id)
    if (row.id !== 'csbuddy') assert(page.includes('href="' + licensePath(id) + '"'), row.id)
  }
}
assert(!(await Bun.file('web/public/start-engines/notices.txt').exists()))
console.log(
  'Verified ' +
    rows.length +
    ' component pages, ' +
    licenses.length +
    ' license texts and ' +
    originals +
    ' original notices.'
)
