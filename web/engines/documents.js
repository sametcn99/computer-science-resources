import { PDFDocument, PageSizes, degrees, StandardFonts, rgb, PDFName } from 'pdf-lib'
import { zipSync } from 'fflate'
import { asset, picture, png, guard, number, json } from './helpers'
import { demo } from './pages'

function selection(text, count) {
  const list = []
  if (text.trim() === 'all') return Array.from({ length: count }, (_, i) => i)
  for (const part of text.trim().split(',')) {
    guard(/^\s*\d+(?:-\d+)?\s*$/.test(part), 'Separate page numbers or ranges with commas.')
    const [a, b = a] = part.split('-').map((s) => number(s, 1, count))
    guard(a <= b && b - a + list.length < 200, 'Use ascending ranges and at most 200 pages.')
    for (let i = a; i <= b; i++) list.push(i - 1)
  }
  return list
}
const read = async (f) => {
  const doc = await PDFDocument.load(f ? await f.arrayBuffer() : demo(), { updateMetadata: false })
  guard(doc.getPageCount() <= 200, 'Use documents with up to 200 pages.')
  return doc
}
export async function run({ files = [], file, id, text, other, mode, options }) {
  guard(text.length < 1000 && other.length < 1000, 'Use shorter options.')
  let doc = await PDFDocument.create()
  const copy = async (src, indices) => {
    guard(indices.length && indices.length + doc.getPageCount() <= 200, 'Keep 1–200 pages.')
    for (const page of await doc.copyPages(src, indices)) doc.addPage(page)
  }
  if (id === 'pdf-blank') {
    const count = number(text, 1, 100)
    for (let i = 0; i < count; i++) doc.addPage(PageSizes[mode])
  } else if (id === 'images-pdf') {
    let pixels = 0
    for (const f of files.length ? files : [null]) {
      const c = await picture(f)
      pixels += c.canvas.width * c.canvas.height
      guard(pixels <= 16000000, 'Use at most 16 megapixels in total.')
      const img = await doc.embedPng(await png(c))
      const page = doc.addPage(mode === 'Image size' ? [img.width, img.height] : PageSizes[mode])
      const { width: w, height: h } = page.getSize()
      const { width, height } = img.scaleToFit(w, h)
      page.drawImage(img, { x: (w - width) / 2, y: (h - height) / 2, width, height })
    }
    doc.setTitle(text)
  } else if (id === 'pdf-merge') {
    guard(files.length !== 1, 'Select two or more PDF files together.')
    const ranges = options?.pages?.split('\n') ?? []
    for (const [index, f] of (files.length ? files : [null, null]).entries()) {
      const src = await read(f)
      await copy(src, selection(ranges[index] || 'all', src.getPageCount()))
    }
    doc.setTitle(text)
  } else {
    const src = await read(file),
      count = src.getPageCount()
    if (id === 'pdf-extract' || id === 'pdf-remove') {
      const pages = selection(text, count)
      await copy(
        src,
        id === 'pdf-remove' ? src.getPageIndices().filter((i) => !pages.includes(i)) : pages
      )
    } else if (id === 'pdf-split') {
      const pages = new Set(selection(text, count))
      guard(pages.size <= 32, 'Split at most 32 pages at once.')
      const parts = {},
        downloads = []
      let total = 0
      for (const i of pages) {
        const part = await PDFDocument.create()
        part.addPage((await part.copyPages(src, [i]))[0])
        const name = 'page-' + (i + 1) + '.pdf',
          data = await part.save()
        total += data.length
        guard(total <= 32000000, 'Split fewer pages at a time.')
        parts[name] = data
        if (mode !== 'ZIP') downloads.push(asset(name, data, 'application/pdf'))
      }
      if (mode === 'ZIP')
        downloads.push(asset('pages.zip', zipSync(parts, { level: 0 }), 'application/zip'))
      return { value: Object.keys(parts).join('\n'), downloads }
    } else {
      doc = src
      if (id === 'pdf-metadata') {
        if (mode === 'Inspect')
          return {
            value: json({
              pages: count,
              title: doc.getTitle() ?? null,
              author: doc.getAuthor() ?? null,
              subject: doc.getSubject() ?? null,
              keywords: doc.getKeywords() ?? null,
              creator: doc.getCreator() ?? null,
              producer: doc.getProducer() ?? null,
              created: doc.getCreationDate(),
              modified: doc.getModificationDate()
            })
          }
        doc.setTitle(text)
        doc.setAuthor(other)
      } else if (id === 'pdf-forms') {
        const fields = doc
          .getForm()
          .getFields()
          .filter((f) => text === '*' || f.getName().includes(text))
        return {
          value:
            fields
              .map(
                (f) =>
                  f.getName() +
                  ' · ' +
                  (f.acroField.getInheritableAttribute(PDFName.of('FT'))?.toString() ?? 'Unknown')
              )
              .join('\n') || 'No matching fields.'
        }
      } else if (id === 'pdf-flatten') {
        doc.getForm().flatten()
        doc.setTitle(text)
      } else if (id === 'pdf-rotate') {
        for (const i of new Set(selection(text, count))) {
          const page = doc.getPage(i)
          page.setRotation(degrees((page.getRotation().angle + parseInt(mode, 10)) % 360))
        }
      } else if (id === 'pdf-crop') {
        const margin = number(text, 0, 500, false)
        for (const page of doc.getPages()) {
          const { x, y, width, height } = page.getCropBox()
          guard(2 * margin < Math.min(width, height), 'Margin too large for a page.')
          page.setCropBox(x + margin, y + margin, width - margin * 2, height - margin * 2)
        }
      } else {
        const font = await doc.embedFont(StandardFonts.HelveticaBold)
        const stamp = id === 'pdf-watermark'
        if (stamp) guard(/^[ -~]{1,60}$/.test(text), 'Use 1–60 printable ASCII characters.')
        const start = stamp ? 0 : number(text, 0, 99999)
        for (const [i, page] of doc.getPages().entries()) {
          const { x, y, width, height } = page.getCropBox()
          const label = stamp
            ? text
            : String(start + i) + (mode === 'Page and total' ? ' / ' + (start + count - 1) : '')
          const size = Math.min(
            stamp ? 48 : 11,
            (width * 0.8) / font.widthOfTextAtSize(label, 1),
            height / 5
          )
          page.drawText(label, {
            font,
            size,
            x: x + (width - font.widthOfTextAtSize(label, size)) / 2,
            y: y + (stamp ? height / 2 : Math.min(16, height / 10)),
            opacity: stamp ? 0.28 : 1,
            color: rgb(0.16, 0.24, 0.32)
          })
        }
      }
    }
  }
  const data = await doc.save()
  guard(data.length <= 32000000, 'Use a smaller document.')
  return {
    value: doc.getPageCount() + ' pages · ' + data.length + ' bytes',
    downloads: [asset(id + '.pdf', data, 'application/pdf')]
  }
}
