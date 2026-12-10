import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { all, pages } from '../app/catalog'
import { origin, resourcePath } from '../app/shared'

const base = process.env.SITE_URL ?? 'http://127.0.0.1:3000'
const paths = ['/rss', ...pages.keys(), ...all.map(resourcePath)]
const images = new Set<string>()
const digests = new Map<string, string>()

async function check(path: string) {
  const response = await fetch(new URL(path, base))
  assert.equal(response.status, 200, path)
  const html = await response.text()
  function meta(key: string) {
    const matches = [
      ...html.matchAll(new RegExp('<meta (?:name|property)="' + key + '" content="([^"]+)"', 'g'))
    ]
    assert.equal(matches.length, 1, path + ' ' + key)
    return matches[0][1]
  }
  const image = new URL(meta('og:image'))
  assert.equal(image.origin, origin)
  assert.match(image.pathname, /^\/og\/[0-9a-f]{24}\.png$/)
  assert(!images.has(image.href), path)
  images.add(image.href)
  assert.equal(meta('twitter:image'), image.href)
  assert.equal(meta('twitter:card'), 'summary_large_image')
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt'))
  assert.equal(meta('og:image:width'), '1200')
  assert.equal(meta('og:image:height'), '630')
  const png = await fetch(new URL(image.pathname, base))
  assert.equal(png.status, 200, path)
  assert.equal(png.headers.get('content-type'), 'image/png')
  const bytes = Buffer.from(await png.arrayBuffer())
  const { format, width, height } = await sharp(bytes).metadata()
  assert.deepEqual([format, width, height], ['png', 1200, 630], path)
  const digest = createHash('sha256').update(bytes).digest('hex')
  assert(!digests.has(digest), path + ' repeats ' + digests.get(digest))
  digests.set(digest, path)
}

const jobs = paths.values()
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (const path of jobs) await check(path)
  })
)
assert.equal((await fetch(new URL('/og/unknown.png', base))).status, 404)
console.log(
  `Verified ${images.size} unique Open Graph and Twitter previews across ${pages.size} archive pages and ${all.length} resources.`
)
