import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { asset, number, guard } from './helpers'
export async function run({ base, text, other, id, mode }) {
  guard(
    text.length <= 64000 &&
      /<svg\b/i.test(text) &&
      !/<!|<\s*(?:image|script|foreignObject|filter|use|style)\b|@import|\bhref\s*=|data:/i.test(
        text
      ),
    'Use plain SVG without includes, images, stylesheets, filters or external references.'
  )
  await initWasm(base + 'index_bg.wasm')
  const fontBuffers = [
    new Uint8Array(await (await fetch(base + 'LibertinusSerif-Regular.otf')).arrayBuffer())
  ]
  const lines = [],
    downloads = []
  let pixels = 0
  for (const scale of id === 'svg-density' ? [1, 2, 3] : [1]) {
    const bounds = id === 'svg-bounds'
    const r = new Resvg(text, {
      font: { fontBuffers, defaultFontFamily: 'Libertinus Serif' },
      fitTo: bounds
        ? { mode: 'original' }
        : { mode: 'width', value: number(other, 1, 4096) * scale },
      background: mode === 'White' ? 'white' : mode === 'Black' ? 'black' : undefined
    })
    if (bounds) {
      const box = r.getBBox()
      guard(box?.width && box.height, 'No visible paths.')
      lines.push('Bounds  ' + [box.x, box.y, box.width, box.height].join(' '))
      r.cropByBBox(box)
      box.free()
    }
    pixels += r.width * r.height
    guard(
      r.width > 0 && r.height > 0 && r.width <= 8192 && r.height <= 8192 && pixels <= 12000000,
      'Use a smaller SVG or output width.'
    )
    const img = r.render()
    lines.push(img.width + ' × ' + img.height + ' px')
    downloads.push(
      asset('drawing' + (scale > 1 ? '@' + scale + 'x' : '') + '.png', img.asPng(), 'image/png')
    )
    img.free()
    r.free()
  }
  return { value: lines.join('\n'), downloads }
}
