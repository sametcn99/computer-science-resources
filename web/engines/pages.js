import { PDFiumLibrary } from '../../node_modules/@hyzyla/pdfium/dist/index.esm.browser.js'
import { canvas, guard, bytes, number } from './helpers'
export function demo() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>'
  ]
  for (const n of [6, 7])
    objects.push(
      '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /MediaBox [0 0 420 280] /Contents ' +
        n +
        ' 0 R >>'
    )
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  for (const title of ['HELLO WORLD', 'DATA SCIENCE']) {
    const content = 'BT /F1 34 Tf 55 126 Td (' + title + ') Tj ET\n'
    objects.push('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream')
  }
  let s = '%PDF-1.4\n',
    offsets = '0000000000 65535 f \n'
  objects.forEach((o, i) => {
    offsets += String(s.length).padStart(10, '0') + ' 00000 n \n'
    s += i + 1 + ' 0 obj\n' + o + '\nendobj\n'
  })
  return bytes(
    s +
      'xref\n0 8\n' +
      offsets +
      'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n' +
      s.length +
      '\n%%EOF'
  )
}
export async function pages(base, file, which, scale, inspect = false) {
  const lib = await PDFiumLibrary.init({ wasmUrl: base + 'pdfium.wasm' })
  const doc = await lib.loadDocument(file ? new Uint8Array(await file.arrayBuffer()) : demo())
  const count = doc.getPageCount(),
    list = []
  for (const term of which.trim().split(/\s*,\s*/)) {
    const [a, b = a, ...rest] = term.split('-').map((n) => number(n, 1, count))
    guard(
      !rest.length && b >= a && b - a + 1 + list.length <= 12,
      'Select up to 12 pages, for example 1-3,5.'
    )
    for (let n = a; n <= b; n++) list.push(n)
  }
  const result = []
  let total = 0
  for (const n of list) {
    const page = doc.getPage(n - 1),
      { originalWidth: width, originalHeight: height } = page.getOriginalSize()
    if (inspect) {
      result.push({
        n,
        width,
        height,
        objects: page.getObjectCount(),
        text: inspect === 'pdf-info' ? '' : page.getText()
      })
      page.close()
      continue
    }
    const factor = scale || Math.min(300 / width, 360 / height)
    total += width * height * factor * factor
    guard(
      width * factor <= 8192 && height * factor <= 8192 && total <= 12000000,
      'Use fewer pages or a smaller scale.'
    )
    const img = await page.render({
      scale: factor,
      render: 'bitmap',
      colorSpace: 'RGBA',
      renderFormFields: false
    })
    const c = canvas(img.width, img.height)
    c.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0)
    result.push({ n, c })
    page.close()
  }
  doc.destroy()
  lib.destroy()
  return { count, result }
}
