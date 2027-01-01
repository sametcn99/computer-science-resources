import { zipSync } from 'fflate'
import { guard, picture, canvas, png, asset, bytes, json } from './helpers'
function ico(images) {
  const dir = 6 + images.length * 16
  const data = new Uint8Array(dir + images.reduce((s, v) => s + v.length, 0)),
    view = new DataView(data.buffer)
  view.setUint16(2, 1, true)
  view.setUint16(4, images.length, true)
  let pos = dir
  images.forEach((image, i) => {
    const offset = 6 + i * 16
    data[offset] = data[offset + 1] = [16, 32, 48][i]
    view.setUint16(offset + 4, 1, true)
    view.setUint16(offset + 6, 32, true)
    view.setUint32(offset + 8, image.length, true)
    view.setUint32(offset + 12, pos, true)
    data.set(image, pos)
    pos += image.length
  })
  return data
}
export async function run({ file, text, other, mode }) {
  const name = text.trim(),
    bg = other.trim()
  guard(name && name.length <= 100, 'Enter an app name up to 100 characters.')
  guard(/^#[a-f\d]{6}$/i.test(bg), 'Use a six-digit HEX background color.')
  const src = (await picture(file, Array.from(name).slice(0, 2).join('').toUpperCase())).canvas
  async function icon(size, opaque = false, mask = false) {
    const c = canvas(size, size)
    if (opaque) {
      c.fillStyle = bg
      c.fillRect(0, 0, size, size)
    }
    const k = mask
      ? (size * 0.8) / Math.hypot(src.width, src.height)
      : size / (mode === 'Cover' ? Math.min : Math.max)(src.width, src.height)
    c.imageSmoothingQuality = 'high'
    c.drawImage(
      src,
      (size - src.width * k) / 2,
      (size - src.height * k) / 2,
      src.width * k,
      src.height * k
    )
    return png(c)
  }
  const sizes = [16, 32, 48, 96],
    files = {},
    icons = []
  for (const n of sizes) files['favicon-' + n + 'x' + n + '.png'] = await icon(n)
  files['favicon.ico'] = ico(sizes.slice(0, 3).map((n) => files['favicon-' + n + 'x' + n + '.png']))
  files['apple-touch-icon.png'] = await icon(180, true)
  for (const n of [192, 512])
    for (const mask of [false, true]) {
      const sizes = n + 'x' + n,
        src = (mask ? 'maskable-' : 'android-chrome-') + sizes + '.png'
      files[src] = await icon(n, true, mask)
      icons.push({ src, sizes, type: 'image/png', purpose: mask ? 'maskable' : 'any' })
    }
  const html = [
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
    ...sizes.map(
      (n) =>
        '<link rel="icon" type="image/png" sizes="' +
        n +
        'x' +
        n +
        '" href="/favicon-' +
        n +
        'x' +
        n +
        '.png">'
    ),
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<meta name="theme-color" content="' + bg + '">'
  ].join('\n')
  files['site.webmanifest'] = bytes(
    json({
      name,
      short_name: Array.from(name).slice(0, 12).join(''),
      start_url: '/',
      display: 'standalone',
      theme_color: bg,
      background_color: bg,
      icons
    })
  )
  files['head.html'] = bytes(html)
  files['README.txt'] = bytes(
    'Copy the icons and site.webmanifest to your site root. Paste head.html into the document head. Adjust root paths if the site is hosted in a subdirectory.'
  )
  return {
    value: Object.keys(files).length + ' files · copy these tags into <head>\n\n' + html,
    downloads: [
      asset('favicon-package.zip', zipSync(files, { level: 1 }), 'application/zip'),
      ...['favicon-32x32.png', 'apple-touch-icon.png', 'maskable-192x192.png'].map((k) =>
        asset(k, files[k], 'image/png')
      )
    ]
  }
}
