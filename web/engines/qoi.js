import encode, { init } from '@jsquash/qoi/encode.js'
import { asset, guard, picture, moduleAt } from './helpers'
export async function run({ file, text, base }) {
  const ctx = await picture(file)
  const { width, height } = ctx.canvas
  guard(width * height <= 4000000, 'Use up to four megapixels.')
  await init({ module: await moduleAt(base + 'qoi_enc.wasm') })
  const data = await encode(ctx.getImageData(0, 0, width, height))
  return {
    value: width + ' × ' + height + ' · ' + data.byteLength + ' bytes',
    downloads: [asset((text.replace(/[^\w-]/g, '_').slice(0, 60) || 'image') + '.qoi', data)]
  }
}
