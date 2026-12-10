import { expect } from 'bun:test'
import sharp from 'sharp'
import { download, fallbackIcon, optimizeIcon, parseHead, publicAddress } from './site-preview'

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
if (!head.preview) throw new Error('Expected head.preview')
expect(head.preview.title).toBe('Learn & practice')
expect(head.preview.description).toBe('First description')
expect(head.preview.site).toBe(undefined)
expect(head.links).toStrictEqual([
  'https://example.org/large.png',
  'https://example.org/learn/small.ico',
  'https://example.org/favicon.ico'
])
expect(parseHead('<title>Access denied</title>', url).preview).toBe(null)
expect(parseHead('<title>This domain for sale</title>', url).blocked).toBe(true)
expect(
  parseHead('<title>Useful page</title><meta name="description" content="&lt;script&gt;">', url)
    .preview?.description
).toBe(undefined)
expect(fallbackIcon('localhost')).toBe(undefined)
for (const address of [
  '10.0.0.1',
  '192.168.0.1',
  '127.0.0.1',
  '169.254.169.254',
  '100.64.0.1',
  '::1',
  '::ffff:127.0.0.1'
])
  expect(!publicAddress(address)).toBeTruthy()
for (const unsafe of [
  'https://127.0.0.1',
  'https://private.internal',
  'https://[::1]/',
  'https://example.org:8080',
  'http://example.org',
  'https://secret@example.org',
  'file:///tmp/example'
])
  await expect(download(new URL(unsafe))).rejects.toThrow(/Invalid destination/)
await expect(optimizeIcon(new TextEncoder().encode('<svg onload="alert(1)"/>'))).rejects.toThrow(
  /Unsupported/
)
const blank = await sharp({ create: { width: 32, height: 32, channels: 4, background: '#0000' } })
  .png()
  .toBuffer()
await expect(optimizeIcon(blank)).rejects.toThrow(/Invisible/)
const snapshot = (await Bun.file(new URL('../data/sites.json', import.meta.url)).json()) as {
  icons: Record<string, string>
}
const ids = new Set(Object.values(snapshot.icons))
for (const id of ids) {
  expect(id).toMatch(/^[0-9a-f]{20}$/)
  const bytes = await Bun.file(
    new URL('../public/favicons/' + id + '.webp', import.meta.url)
  ).bytes()
  expect(Bun.SHA256.hash(bytes, 'hex').slice(0, 20)).toBe(id)
  const { width, height, format } = await sharp(bytes).metadata()
  expect([width, height, format]).toStrictEqual([64, 64, 'webp'])
}
console.log(
  'Verified preview parsing, destination checks and',
  ids.size,
  'optimized favicon files.'
)
