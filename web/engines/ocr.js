import { createWorker } from 'tesseract.js'
import { canvas, number, guard, picture, png, asset } from './helpers'
import { pages } from './pages'
export async function run({ id, file, text, mode, base }) {
  let c
  if (id === 'pdf-ocr')
    c = (await pages(base, file, String(number(text, 1, 100000)), 2)).result[0].c
  else if (file) c = await picture(file)
  else {
    c = canvas(600, 160)
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 600, 160)
    c.font = '58px sans-serif'
    c.fillStyle = '#000'
    c.fillText(id === 'ocr' ? text : 'HELLO WORLD', 30, 104, 540)
  }
  let rect
  if (id === 'ocr-region') {
    const a = text
        .trim()
        .split(/[,\s]+/)
        .map(Number),
      [left, top, width, height] = a
    guard(
      a.length === 4 &&
        a.every(Number.isInteger) &&
        left >= 0 &&
        top >= 0 &&
        width > 0 &&
        height > 0 &&
        left + width <= c.canvas.width &&
        top + height <= c.canvas.height,
      'Use a rectangle inside the picture.'
    )
    rect = { left, top, width, height }
  }
  const worker = await createWorker(mode === 'Turkish' ? 'tur' : 'eng', 1, {
    workerPath: base + 'worker.min.js',
    corePath: base + 'tesseract-core-lstm.wasm.js',
    langPath: base.slice(0, -1),
    workerBlobURL: false,
    cacheMethod: 'none'
  })
  try {
    const img = await png(c)
    const { data } = await worker.recognize(img, rect ? { rectangle: rect } : {})
    return {
      value: data.text.trim() || 'No text recognized.',
      summary: 'Confidence ' + data.confidence + '%',
      downloads: [
        asset('recognized.txt', data.text, 'text/plain'),
        asset('source.png', img, 'image/png')
      ]
    }
  } finally {
    await worker.terminate()
  }
}
