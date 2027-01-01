import encode, { init } from '@jsquash/jxl/encode.js'
import { asset, guard, number, picture, moduleAt } from './helpers'
export async function run({ file, text, base, mode }) {
  const ctx = await picture(file)
  const { width, height } = ctx.canvas
  guard(width * height <= 4000000, 'Use up to four megapixels.')
  await init({ module: await moduleAt(base + 'jxl_enc_simd.wasm') })
  const data = await encode(ctx.getImageData(0, 0, width, height), {
    quality: number(text, 1, 100),
    effort: 4,
    lossless: mode === 'Lossless'
  })
  return {
    value: width + ' × ' + height + ' · ' + data.byteLength + ' bytes',
    downloads: [asset('image.jxl', data)]
  }
}
