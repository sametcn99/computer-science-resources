export const bytes = (s) => new TextEncoder().encode(s)
export const json = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? String(v) : v), 2)
export const asset = (name, data, type = 'application/octet-stream') => ({
  name,
  blob: new Blob([data], { type })
})
export function guard(ok, message) {
  if (!ok) throw Error(message)
}
export function number(s, min, max, integer = true) {
  const n = Number(s)
  guard(
    String(s).trim() &&
      Number.isFinite(n) &&
      n >= min &&
      n <= max &&
      (!integer || Number.isInteger(n)),
    'Use a number from ' + min + ' to ' + max + '.'
  )
  return n
}
export function canvas(w, h) {
  guard(
    w >= 1 && h >= 1 && w <= 8192 && h <= 8192 && w * h <= 12000000,
    'Image exceeds 12 megapixels or 8,192 pixels per side.'
  )
  const c = new OffscreenCanvas(Math.round(w), Math.round(h)).getContext('2d', {
    willReadFrequently: true
  })
  guard(c, 'Canvas support is required.')
  return c
}
export async function picture(file, label = 'CS') {
  if (file) {
    guard(file.size <= 8000000, 'Choose an image up to 8 MB.')
    const { checkSize } = await import('../kit/pictures')
    checkSize(await file.arrayBuffer())
    const img = await createImageBitmap(file)
    const c = canvas(img.width, img.height)
    c.drawImage(img, 0, 0)
    img.close()
    return c
  }
  const c = canvas(512, 512),
    g = c.createLinearGradient(0, 0, 512, 440)
  g.addColorStop(0, '#acefd4')
  g.addColorStop(1, '#4fb3a6')
  c.fillStyle = g
  c.beginPath()
  c.roundRect(0, 0, 512, 512, 114)
  c.fill()
  c.fillStyle = '#102635'
  c.font = 'bold 234px sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillText(label, 256, 269, 440)
  return c
}
export const png = async (c) => new Uint8Array(await (await c.canvas.convertToBlob()).arrayBuffer())
export async function moduleAt(path) {
  return WebAssembly.compile(await (await fetch(path)).arrayBuffer())
}
export function tabular(rows) {
  guard(rows.length <= 10000, 'Limit the result to 10,000 rows.')
  let length = 0
  const out = rows.map((row) => {
    const line = Object.values(row)
      .map((v) => (v === null ? 'NULL' : typeof v === 'object' ? json(v) : String(v)))
      .join('\t')
    length += line.length
    guard(length <= 1000000, 'Select fewer rows or columns.')
    return line
  })
  return rows.length ? Object.keys(rows[0]).join('\t') + '\n' + out.join('\n') : 'No rows'
}
