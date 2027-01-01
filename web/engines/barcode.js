import { readBarcodes, writeBarcode, prepareZXingModule } from 'zxing-wasm/full'
import { zipSync } from 'fflate'
import { asset, guard, json, picture } from './helpers'
export async function run({ base, id, file, text, mode, other, options }) {
  prepareZXingModule({ overrides: { locateFile: () => base + 'zxing_full.wasm' } })
  if (!['qr-read', 'barcode', 'data-matrix'].includes(id)) {
    const format =
      {
        'barcode-create': mode,
        'retail-code': mode,
        'matrix-create': 'DataMatrix',
        'aztec-create': 'Aztec',
        pdf417: 'PDF417'
      }[id] ?? 'QRCode'
    const clean = (s) => s.replace(/([\\;,:"])/g, '\\$1').replace(/[\r\n]/g, ' ')
    let payload = text
    if (id === 'qr-wifi') {
      guard(text.trim() && (mode === 'Open' || other), 'Supply the network name and passphrase.')
      payload =
        'WIFI:T:' +
        (mode === 'Open' ? 'nopass' : mode) +
        ';S:' +
        clean(text) +
        ';' +
        (mode === 'Open' ? '' : 'P:' + clean(other) + ';') +
        ';'
    }
    if (id === 'qr-contact') {
      const [email, phone] = other.trim().split(/\r?\n/)
      guard(text.trim() && email, 'Enter a name and email.')
      payload = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:' + clean(text),
        'N:' + clean(text) + ';;;;',
        'EMAIL:' + clean(email),
        'TEL:' + clean(phone ?? ''),
        'END:VCARD'
      ].join('\r\n')
    }
    const rows = id === 'qr-batch' ? text.split(/\r?\n/).filter(Boolean) : [payload]
    guard(rows.length && rows.length <= 40, 'Use 1–40 lines.')
    const scale = Number(options?.scale ?? 4)
    guard(Number.isInteger(scale) && scale >= 2 && scale <= 6, 'Use a scale of 2 to 6.')
    const parts = {}
    for (const [i, s] of rows.entries()) {
      guard(s.length && s.length <= 800, 'Use 1–800 characters per code.')
      const { image, error } = await writeBarcode(s, { format, scale })
      guard(image, error || 'Check the payload for this format.')
      if (id !== 'qr-batch')
        return {
          value: format + ' · ' + image.size + ' bytes',
          downloads: [{ name: 'code.png', blob: image }]
        }
      parts['code-' + (i + 1) + '.png'] = new Uint8Array(await image.arrayBuffer())
    }
    return {
      value: rows.length + ' QR codes',
      downloads: [asset('codes.zip', zipSync(parts), 'application/zip')]
    }
  }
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
    tryHarder: options?.effort !== 'Fast'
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
