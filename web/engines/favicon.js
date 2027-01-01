import { zipSync } from 'fflate'
import { guard, canvas, png, asset, bytes } from './helpers'
import { frames, ico, svg, manifest } from '../app/tools/favicon-package'

function container(images) {
  const dir = 6 + images.length * 16
  const data = new Uint8Array(dir + images.reduce((s, v) => s + v.length, 0)),
    view = new DataView(data.buffer)
  view.setUint16(2, 1, true)
  view.setUint16(4, images.length, true)
  let pos = dir
  images.forEach((image, i) => {
    const offset = 6 + i * 16
    data[offset] = data[offset + 1] = frames[i]
    view.setUint16(offset + 4, 1, true)
    view.setUint16(offset + 6, 32, true)
    view.setUint32(offset + 8, image.length, true)
    view.setUint32(offset + 12, pos, true)
    data.set(image, pos)
    pos += image.length
  })
  return data
}
const types = {
  [ico]: 'image/vnd.microsoft.icon',
  [svg]: 'image/svg+xml',
  [manifest]: 'application/manifest+json',
  'head.html': 'text/html',
  'README.txt': 'text/plain',
  'metadata.ts': 'text/plain'
}
export async function run({ pack, source, images }) {
  guard(pack && images, 'Refresh the favicon generator and try again.')
  const files = Object.create(null)
  async function render(face, size) {
    const c = canvas(size, size)
    c.imageSmoothingQuality = 'high'
    c.drawImage(images[face], 0, 0, size, size)
    return png(c)
  }
  for (const { face, file, size } of pack.raster) files[file] = await render(face, size)
  // ICO frames are internal. Never include an unselected standalone PNG in the ZIP.
  if (pack.ico) {
    const layers = []
    for (const n of frames)
      layers.push(files['favicon-' + n + 'x' + n + '.png'] ?? (await render('web', n)))
    files[ico] = container(layers)
  }
  if (pack.svg) files[svg] = bytes(source)
  for (const [name, text] of Object.entries(pack.installation)) files[name] = bytes(text)
  guard(Object.keys(files).length === pack.count, 'Check your icon selection.')
  return {
    value: pack.html,
    downloads: [
      asset('favicon-package.zip', zipSync(files, { level: 1 }), 'application/zip'),
      ...Object.keys(files).map((name) => asset(name, files[name], types[name] ?? 'image/png'))
    ]
  }
}
