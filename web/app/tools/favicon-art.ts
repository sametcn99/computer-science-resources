import { checkSize } from '../../kit/pictures'
import { type Face, firstLetters } from './favicon-package'

// Original marks on a 24-unit grid. The picker and the exported file use the same paths.
export const marks = {
  Bolt: 'M14 0 2 14h8l-1 10L22 9h-9z',
  Code: 'm7 4 3 3-5 5 5 5-3 3-7-8zm10 0 7 8-7 8-3-3 5-5-5-5z',
  Bloom: 'M12 7C18-8 29 8 17 12 29 16 18 32 12 17 6 32-5 16 7 12-5 8 6-8 12 7Z',
  Star: 'M12 0C14 8 16 10 24 12 16 14 14 16 12 24 10 16 8 14 0 12 8 10 10 8 12 0Z',
  Heart: 'M12 22 2 12C-5 3 7-2 12 6 17-2 29 3 22 12Z',
  Peaks: 'M0 21 8 5l4 8 5-10 7 18z',
  Stack: 'm12 0 12 6-12 6L0 6zm-9 10 9 4.5 9-4.5 3 2-12 6L0 12zm0 6 9 4.5 9-4.5 3 2-12 6-12-6z',
  Terminal: 'M1 4h5l8 8-8 8H1l8-8zm12 13h10v3H13z'
}
export const themes = [
  ['Lagoon', '#99f7d9', '#38b9bc', '#073c41'],
  ['Aurora', '#ba91ff', '#6357f6', '#ffffff'],
  ['Citrus', '#fcec86', '#f79147', '#401d1c'],
  ['Blush', '#ff98b0', '#d92f68', '#ffffff'],
  ['Midnight', '#344763', '#101728', '#a5ffdd'],
  ['Cloud', '#ffffff', '#d6e1f0', '#132033']
] as const
export type Art = {
  source: 'Text' | 'Symbol' | 'Image'
  mark: keyof typeof marks
  text: string
  font: 'sans-serif' | 'serif' | 'monospace'
  fill: 'Solid' | 'Gradient' | 'Transparent'
  from: string
  to: string
  ink: string
  radius: number
  padding: number
  fit: 'Contain' | 'Cover'
}
export const initial: Art = {
  source: 'Text',
  mark: 'Bolt',
  text: '',
  font: 'sans-serif',
  fill: 'Gradient',
  from: themes[0][1],
  to: themes[0][2],
  ink: themes[0][3],
  radius: 24,
  padding: 17,
  fit: 'Contain'
}
export type Picture = { name: string; uri: string; width: number; height: number }
export function initials(name: string) {
  const words = name.trim().split(/\s+/)
  return firstLetters(
    words.length > 1
      ? words
          .slice(0, 2)
          .map((w) => firstLetters(w, 1))
          .join('')
      : name,
    2
  ).toUpperCase()
}
function xml(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
export function artwork(a: Art, name: string, face: Face, picture?: Picture) {
  const web = face === 'web'
  const mask = face === 'mask'
  const background =
    a.fill === 'Gradient' ? 'url(#blend)' : a.fill === 'Transparent' && web ? 'none' : a.from
  const r = web ? a.radius : 0
  // Enclose the whole square in the maskable icon's central 80% circle.
  const side = Math.min(100 - a.padding * 2, mask ? 80 / Math.SQRT2 : 100)
  const pos = (100 - side) / 2
  let mark = ''
  if (a.source === 'Symbol') {
    mark =
      '<path fill="' +
      a.ink +
      '" transform="translate(' +
      pos +
      ' ' +
      pos +
      ') scale(' +
      side / 24 +
      ')" d="' +
      marks[a.mark] +
      '"/>'
  } else if (a.source === 'Image') {
    if (picture)
      mark =
        '<svg x="' +
        pos +
        '" y="' +
        pos +
        '" width="' +
        side +
        '" height="' +
        side +
        '" overflow="hidden"><image width="100%" height="100%" preserveAspectRatio="xMidYMid ' +
        (a.fit === 'Cover' ? 'slice' : 'meet') +
        '" href="' +
        picture.uri +
        '"/></svg>'
  } else {
    const letters = firstLetters(a.text || initials(name), 3)
    const count = Array.from(new Intl.Segmenter().segment(letters)).length
    const fontSize = side * (count === 1 ? 1.06 : count === 2 ? 0.64 : 0.44)
    mark =
      '<text x="50" y="' +
      (50 + fontSize * 0.36) +
      '" text-anchor="middle" font-family="' +
      a.font +
      '" font-size="' +
      fontSize +
      '" font-weight="700" fill="' +
      a.ink +
      '">' +
      xml(letters) +
      '</text>'
  }
  const box = '<rect width="100" height="100" rx="' + r + '"'
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100"><defs>' +
    (a.fill === 'Gradient'
      ? '<linearGradient id="blend" x2=".8" y2="1"><stop stop-color="' +
        a.from +
        '"/><stop offset="1" stop-color="' +
        a.to +
        '"/></linearGradient>'
      : '') +
    '<clipPath id="shape">' +
    box +
    '/></clipPath></defs>' +
    box +
    ' fill="' +
    background +
    '"/><g clip-path="url(#shape)">' +
    mark +
    '</g></svg>'
  )
}
export function svgUrl(text: string) {
  return URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
}
async function decode(text: string) {
  const url = svgUrl(text)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}
export async function pixels(text: string) {
  const image = await decode(text)
  const canvas = new OffscreenCanvas(1024, 1024)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas is unavailable in this browser.')
  ctx.drawImage(image, 0, 0, 1024, 1024)
  return canvas.transferToImageBitmap()
}
async function vector(file: File) {
  const error =
    'Choose a simple SVG with a viewBox, without scripts, stylesheets, filters or external resources.'
  if (file.size > 256000) throw Error('Use a static SVG up to 256 kB.')
  const source = (await file.text())
    .trim()
    .replace(/^<\?xml\s[^>]*\?>/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  if (/<!|<\?/.test(source)) throw Error(error)
  const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
  if (!(root instanceof SVGSVGElement)) throw Error(error)
  const nodes = root.querySelectorAll('*')
  if (nodes.length > 3000) throw Error(error)
  for (const node of [root, ...nodes]) {
    if (
      !/^(svg|g|defs|path|circle|rect|ellipse|line|polyline|polygon|linearGradient|radialGradient|stop|clipPath|title|desc|text|tspan)$/.test(
        node.localName
      )
    )
      throw Error(error)
    for (const attr of node.attributes) {
      if (
        /^(?:on|href|src|base|filter)/i.test(attr.localName) ||
        (/\\|@|url\s*\((?!#)|(?:https?|data|javascript):/i.test(attr.value) &&
          !attr.name.startsWith('xmlns'))
      )
        throw Error(error)
    }
  }
  const { x, y, width, height } = root.viewBox.baseVal
  const w = width || root.width.baseVal.value,
    h = height || root.height.baseVal.value
  if (!Number.isFinite(w + h) || Math.min(w, h) <= 0 || Math.max(w, h) / Math.min(w, h) > 100)
    throw Error(error)
  root.setAttribute('viewBox', [x, y, w, h].join(' '))
  root.setAttribute('width', String(Math.max(1, Math.round((w * 1024) / Math.max(w, h)))))
  root.setAttribute('height', String(Math.max(1, Math.round((h * 1024) / Math.max(w, h)))))
  return decode(new XMLSerializer().serializeToString(root))
}
// Decode only local images. Embed freshly rendered pixels, never uploaded markup or metadata.
export async function loadPicture(file: File): Promise<Picture> {
  if (file.size > 8000000) throw Error('Choose one image up to 8 MB.')
  let image: ImageBitmap | HTMLImageElement
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) image = await vector(file)
  else {
    if (file.size < 24) throw Error('Choose a valid PNG, JPEG, WebP or SVG file.')
    try {
      checkSize(await file.arrayBuffer())
    } catch {
      throw Error(
        'Choose a PNG, JPEG or WebP up to 12 megapixels and 8,192 pixels per side, or a simple SVG.'
      )
    }
    image = await createImageBitmap(file)
  }
  const { width, height } = image
  const scale = Math.min(1, 1024 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas is unavailable in this browser.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  if ('close' in image) image.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Could not read this image.'))))
  )
  const uri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('Could not read this image.'))
    reader.readAsDataURL(blob)
  })
  return { name: file.name, width, height, uri }
}
