import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { download, fallbackIcon, optimizeIcon, parseHead, publicAddress } from './site-preview.mjs'

const url = new URL('https://example.org/learn/')
const head = parseHead(
  `<head>
<title>Fallback title</title>
<meta property="og:title" content="Learn &amp; practice">
<meta name="description" content="First description">
<meta name="twitter:description" content="Second description">
<link rel="icon" href="small.ico">
<link rel="apple-touch-icon" sizes="96x96" href="/large.png">
<link rel="icon" href="data:image/svg+xml,foo">
</head><body><meta property="og:site_name" content="Ignore this"></body>`,
  url
)
assert.equal(head.preview.title, 'Learn & practice')
assert.equal(head.preview.description, 'First description')
assert.equal(head.preview.site, undefined)
assert.deepEqual(head.links, [
  'https://example.org/large.png',
  'https://example.org/learn/small.ico',
  'https://example.org/favicon.ico'
])
assert.equal(parseHead('<title>Access denied</title>', url).preview, null)
assert.equal(parseHead('<title>This domain for sale</title>', url).blocked, true)
assert.equal(
  parseHead('<title>Useful page</title><meta name="description" content="&lt;script&gt;">', url)
    .preview.description,
  undefined
)
assert.equal(fallbackIcon('localhost'), undefined)
for (const address of [
  '10.0.0.1',
  '192.168.0.1',
  '127.0.0.1',
  '169.254.169.254',
  '100.64.0.1',
  '::1',
  '::ffff:127.0.0.1'
])
  assert(!publicAddress(address))
for (const unsafe of [
  'https://127.0.0.1',
  'https://private.internal',
  'https://[::1]/',
  'https://example.org:8080',
  'http://example.org',
  'https://secret@example.org',
  'file:///tmp/example'
])
  await assert.rejects(download(new URL(unsafe)), /Invalid destination/)
await assert.rejects(optimizeIcon(Buffer.from('<svg onload="alert(1)"/>')), /Unsupported/)
const blank = await sharp({ create: { width: 32, height: 32, channels: 4, background: '#0000' } })
  .png()
  .toBuffer()
await assert.rejects(optimizeIcon(blank), /Invisible/)
const snapshot = JSON.parse(await readFile(new URL('../data/sites.json', import.meta.url)))
const ids = new Set(Object.values(snapshot.icons))
for (const id of ids) {
  assert.match(id, /^[0-9a-f]{20}$/)
  const bytes = await readFile(new URL('../public/favicons/' + id + '.webp', import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 20), id)
  const { width, height, format } = await sharp(bytes).metadata()
  assert.deepEqual([width, height, format], [64, 64, 'webp'])
}
console.log(
  'Verified preview parsing, destination checks and',
  ids.size,
  'optimized favicon files.'
)
