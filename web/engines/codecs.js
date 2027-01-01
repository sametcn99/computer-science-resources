import avif, { init as startAvif } from '@jsquash/avif/encode.js'
import jpeg, { init as startJpeg } from '@jsquash/jpeg/encode.js'
import webp, { init as startWebp } from '@jsquash/webp/encode.js'
import optimize, { init as startPng } from '@jsquash/oxipng/optimise.js'
import { moduleAt, picture, asset, guard, number, png } from './helpers'
export async function run({ base, id, text, file }) {
  const c = await picture(file)
  const { width: w, height: h } = c.canvas
  guard(w * h <= 4000000, 'Use up to four megapixels for codec comparisons.')
  const data = c.getImageData(0, 0, w, h),
    downloads = []
  const start = async (f, name) => f({ module: await moduleAt(base + name + '.wasm') })
  let original = file?.size
  if (id === 'png-optimize') {
    await start(startPng, 'squoosh_oxipng_bg')
    const src =
      file && new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0) === 0x89504e47
        ? new Uint8Array(await file.arrayBuffer())
        : await png(c)
    original = src.length
    const out = await optimize(src.buffer, { level: number(text, 1, 4) })
    downloads.push(asset('optimized.png', out.byteLength < src.length ? out : src, 'image/png'))
  } else {
    const quality = number(text, 1, 100)
    await start(startAvif, 'avif_enc_simd')
    downloads.push(asset('image.avif', await avif(data, { quality, speed: 8 }), 'image/avif'))
    if (id === 'image-compare') {
      await start(startWebp, 'webp_enc_simd')
      downloads.push(asset('image.webp', await webp(data, { quality }), 'image/webp'))
      await start(startJpeg, 'mozjpeg_enc')
      c.globalCompositeOperation = 'destination-over'
      c.fillStyle = 'white'
      c.fillRect(0, 0, w, h)
      downloads.push(
        asset('image.jpg', await jpeg(c.getImageData(0, 0, w, h), { quality }), 'image/jpeg')
      )
    }
  }
  return {
    value:
      w +
      ' × ' +
      h +
      (original ? ' · Input ' + original + ' bytes' : '') +
      '\n' +
      downloads.map((x) => x.name + '  ' + x.blob.size + ' bytes').join('\n'),
    downloads
  }
}
