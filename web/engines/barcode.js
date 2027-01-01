import { readBarcodes, writeBarcode, prepareZXingModule } from 'zxing-wasm/full'
import { guard, json, picture } from './helpers'
export async function run({ base, id, file, text }) {
  prepareZXingModule({ overrides: { locateFile: () => base + 'zxing_full.wasm' } })
  const format = id === 'qr-read' ? 'QRCode' : id === 'data-matrix' ? 'DataMatrix' : 'Code128'
  let input = file
  if (!file) {
    guard(text && text.length <= 140, 'Use a sample below 140 characters or choose an image.')
    const result = await writeBarcode(text, { format, scale: 5 })
    guard(result.image, result.error || 'Choose another sample.')
    input = result.image
  } else {
    const c = await picture(file)
    input = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
  }
  const rows = await readBarcodes(input, {
    formats: id === 'barcode' ? [] : [format],
    tryHarder: true
  })
  guard(rows.length, 'No readable code. Try a sharp image with a clear margin.')
  return {
    value:
      id === 'barcode'
        ? json(rows.map(({ format, text, position }) => ({ format, text, position })))
        : rows.map((r) => r.text).join('\n'),
    downloads: file ? [] : [{ name: 'sample.png', blob: input }]
  }
}
