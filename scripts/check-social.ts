import { expect } from 'bun:test'
import sharp from 'sharp'
import { all, pages } from '../web/app/catalog'
import { origin, resourcePath } from '../web/app/shared'

const base = Bun.env.SITE_URL ?? 'http://127.0.0.1:3000'
const paths = [
  '/rss',
  '/api-reference',
  ...[...pages].filter(([, entry]) => entry.collection.rows.length).map(([path]) => path),
  ...all.map(resourcePath)
]
const images = new Set<string>()
const digests = new Map<string, string>()

async function check(path: string) {
  const response = await fetch(new URL(path, base))
  expect(response.status, path).toBe(200)
  const html = await response.text()
  function meta(key: string) {
    const matches = [
      ...html.matchAll(new RegExp('<meta (?:name|property)="' + key + '" content="([^"]+)"', 'g'))
    ]
    expect(matches.length, path + ' ' + key).toBe(1)
    return matches[0][1]
  }
  const image = new URL(meta('og:image'))
  expect(image.origin).toBe(origin)
  expect(image.pathname).toMatch(/^\/og\/[0-9a-f]{24}\.png$/)
  expect(!images.has(image.href), path).toBeTruthy()
  images.add(image.href)
  expect(meta('twitter:image')).toBe(image.href)
  expect(meta('twitter:card')).toBe('summary_large_image')
  expect(meta('twitter:image:alt')).toBe(meta('og:image:alt'))
  expect(meta('og:image:width')).toBe('1200')
  expect(meta('og:image:height')).toBe('630')
  const png = await fetch(new URL(image.pathname, base))
  expect(png.status, path).toBe(200)
  expect(png.headers.get('content-type')).toBe('image/png')
  const bytes = await png.bytes()
  const { format, width, height } = await sharp(bytes).metadata()
  expect([format, width, height], path).toStrictEqual(['png', 1200, 630])
  const digest = Bun.SHA256.hash(bytes, 'hex')
  expect(!digests.has(digest), path + ' repeats ' + digests.get(digest)).toBeTruthy()
  digests.set(digest, path)
}

const jobs = paths.values()
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (const path of jobs) await check(path)
  })
)
expect((await fetch(new URL('/og/unknown.png', base))).status).toBe(404)
console.log(
  `Verified ${images.size} unique Open Graph and Twitter previews across ${pages.size} archive pages and ${all.length} resources.`
)
