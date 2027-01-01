import { pages } from './pages'
import { number, canvas, png, asset, guard } from './helpers'
export async function run({ base, id, text, other, file, mode }) {
  const inspect = ['pdf-text', 'pdf-info', 'pdf-search'].includes(id)
  const image = ['pdf-jpeg', 'pdf-webp'].includes(id)
  const { count, result } = await pages(
    base,
    file,
    id === 'pdf-png' ? String(number(text, 1, 100000)) : text,
    id === 'pdf-png' || image ? number(other, 0.25, 3, false) : 0,
    inspect ? id : false
  )
  if (inspect) {
    if (id === 'pdf-search') guard(other.trim(), 'Enter a term to find.')
    const normalize = (s) => (mode === 'Ignore case' ? s.toLowerCase() : s)
    const value =
      result
        .map(({ n, width, height, objects, text }) => {
          const title = 'Page ' + n
          if (id === 'pdf-info')
            return title + ' · ' + width + ' × ' + height + ' pt · ' + objects + ' objects'
          if (id === 'pdf-search')
            return text
              .split(/\r?\n/)
              .filter((line) => normalize(line).includes(normalize(other)))
              .map((line) => title + ' · ' + line)
              .join('\n')
          return title + '\n' + (text || 'No selectable text. Try PDF OCR.')
        })
        .filter(Boolean)
        .join('\n\n') || 'No matches.'
    return { value, downloads: [asset('pages.txt', value, 'text/plain')] }
  }
  const downloads = []
  if (image) {
    const ext = id.slice(4),
      type = 'image/' + ext
    for (const { n, c } of result) {
      const blob = await c.canvas.convertToBlob({ type, quality: 0.9 })
      guard(blob.type === type, 'Encoding unavailable in this browser.')
      downloads.push({ name: 'page-' + n + '.' + ext, blob })
    }
    return { value: downloads.length + ' pages rendered', downloads }
  }
  if (id === 'pdf-contact') {
    const cols = number(other, 1, 4),
      c = canvas(cols * 320, 400 * Math.ceil(result.length / cols))
    c.fillStyle = '#e6ebec'
    c.fillRect(0, 0, c.canvas.width, c.canvas.height)
    c.fillStyle = '#253242'
    c.font = '14px sans-serif'
    for (const [i, { n, c: page }] of result.entries()) {
      const x = (i % cols) * 320,
        y = Math.floor(i / cols) * 400
      c.drawImage(page.canvas, x + 160 - page.canvas.width / 2, y + 10)
      c.fillText('Page ' + n, x + 14, y + 389)
    }
    downloads.push(asset('contact-sheet.png', await png(c), 'image/png'))
  } else
    for (const { n, c } of result)
      downloads.push(asset('page-' + n + '.png', await png(c), 'image/png'))
  return { value: count + ' pages · rendered ' + result.map((x) => x.n).join(', '), downloads }
}
