import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'

import { saveRanks } from '../metadata/store'
import { runtimePath } from '../../shared/runtime/database'
import { openRuntime } from '../runtime'
import { Database } from 'bun:sqlite'
import { expect, spyOn } from 'bun:test'
import { refreshRanks } from '../metadata/ranks'
import sharp from 'sharp'
import { download, fallbackIcon, optimizeIcon, parseHead, publicAddress } from '../metadata/preview'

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
// Exercise the SQLite -> public asset path even on a checkout without cached publisher data.
const root = mkdtempSync(tmpdir() + '/csbuddy-metadata-')
try {
  const db = openRuntime(root)
  const webp = await sharp({
    create: { width: 64, height: 64, channels: 3, background: '#208080' }
  })
    .webp()
    .toBuffer()
  const id = Bun.SHA256.hash(webp, 'hex').slice(0, 20)
  try {
    db.run('INSERT INTO images VALUES(?,?)', [id, webp])
    for (const host of ['example.org', 'www.example.org'])
      db.run('INSERT INTO icons VALUES(?,?)', [host, id])
    db.run('INSERT INTO previews VALUES(?,?,?)', [
      url.href,
      JSON.stringify(head.preview),
      Date.now()
    ])
    saveRanks(db, 'TEST', { 'example.org': 10 })
    expect(() => saveRanks(db, 'BAD', { 'example.org': Number.NaN })).toThrow()
    expect(db.query('SELECT preview FROM previews WHERE url=?').get(url.href)).toEqual({
      preview: JSON.stringify(head.preview)
    })
    // Simulate a compromised ranking service without making any network requests.
    // Mocked transport has no wall-clock delay. check-pacing.ts exercises the real queue.
    const pause = spyOn(Bun, 'sleep').mockResolvedValue(undefined)
    const dns = spyOn(Bun.dns, 'lookup').mockResolvedValue([
      { address: '8.8.8.8', family: 4, ttl: 60 }
    ])
    const request = spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1/' } })
    )
    try {
      request.mockResolvedValueOnce(new Response(null, { status: 404 }))
      expect(await refreshRanks(db)).toBeUndefined()
      expect(request).toHaveBeenCalledTimes(2)
      expect(new Headers(request.mock.calls[1][1]?.headers).get('user-agent')).toBe(
        'CSBuddyBot/1.0 (+https://csbuddy.dev/bot)'
      )
      expect(request.mock.calls[1][1]?.redirect).toBe('manual')
      expect(String(request.mock.calls[1][0])).toBe('https://8.8.8.8/top-1m-id')
      dns.mockResolvedValue([{ address: '169.254.169.254', family: 4, ttl: 60 }])
      expect(await refreshRanks(db)).toBeUndefined()
      expect(request).toHaveBeenCalledTimes(2)
      dns.mockResolvedValue([{ address: '8.8.8.8', family: 4, ttl: 60 }])
      request.mockResolvedValueOnce(new Response('A'.repeat(129)))
      expect(await refreshRanks(db)).toBeUndefined()
      expect(request).toHaveBeenCalledTimes(3)
    } finally {
      request.mockRestore()
      dns.mockRestore()
      pause.mockRestore()
    }
    expect(db.query('SELECT rank FROM ranks').get()).toEqual({ rank: 10 })
    expect(db.query('SELECT count(DISTINCT id) n FROM icons').get()).toEqual({ n: 1 })
    expect(
      db
        .query('SELECT webp FROM icons JOIN images USING(id) WHERE host=?')
        .values('example.org')[0][0]
    ).toEqual(new Uint8Array(webp))
  } finally {
    db.close()
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}

let count = 0
if (existsSync(runtimePath)) {
  const db = new Database(runtimePath, { readonly: true })
  try {
    expect(db.query('PRAGMA foreign_key_check').get()).toBeNull()
    const images = db
      .query<{ id: string; webp: Uint8Array }, []>('SELECT id,webp FROM images')
      .all()
    for (const { id, webp } of images) {
      expect(Bun.SHA256.hash(webp, 'hex').slice(0, 20)).toBe(id)
      const { width, height, format } = await sharp(webp).metadata()
      expect([width, height, format]).toStrictEqual([64, 64, 'webp'])
    }
    count = images.length
  } finally {
    db.close()
  }
}
console.log('Verified preview parsing, publication and', count, 'cached icons.')
