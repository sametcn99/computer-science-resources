// Run from web/ so production uses the same compiled catalog as Next.
import { archive, indexText, links } from '../app/agent-content'

const scalar = await Bun.file(
  '../node_modules/@scalar/api-reference/dist/browser/standalone.js'
).bytes()
const catalog = new TextEncoder().encode(
  indexText() + '\n\n## All resources\n\n' + links(archive.rows) + '\n'
)
for (const [name, bytes] of [
  ['scalar.js', scalar],
  ['llms-full.txt', catalog]
] as const) {
  const gzip = Bun.gzipSync(bytes, { level: 9 })
  await Bun.write('.search/' + name + '.gz', gzip)
  console.log('Precompressed', name, bytes.length, '→', gzip.length, 'bytes')
}
