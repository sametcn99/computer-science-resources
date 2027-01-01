import { type Input, requireInput as check, Invalid } from './operation'
const demo = 'Demo landscape'
function canvas(w: number, h: number) {
  check(
    w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 12000000,
    'Use dimensions up to 8,192 pixels per side and 12 megapixels.'
  )
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Invalid('Canvas is unavailable in this browser.')
  return ctx
}
function sample() {
  const c = canvas(600, 360)
  const g = c.createLinearGradient(0, 0, 0, 360)
  g.addColorStop(0, '#1d2543')
  g.addColorStop(1, '#65ddc1')
  c.fillStyle = g
  c.fillRect(0, 0, 600, 360)
  c.fillStyle = '#ffd193'
  c.beginPath()
  c.arc(427, 135, 70, 0, 2 * Math.PI)
  c.fill()
  for (const [i, color] of ['#437783', '#204352', '#0b2534'].entries()) {
    c.beginPath()
    c.moveTo(0, 360)
    for (let x = 0; x <= 600; x += 30)
      c.lineTo(x, 175 + 58 * i + 45 * Math.sin(x / 66 + i * 1.4) + 15 * Math.cos(x / 33 + i * 5))
    c.lineTo(600, 360)
    c.fillStyle = color
    c.fill()
  }
  return c.canvas
}
function integer(s: string, min: number, max: number) {
  const v = Number(s)
  check(
    s.trim() && Number.isInteger(v) && v >= min && v <= max,
    'Use an integer from ' + min + ' to ' + max + '.'
  )
  return v
}
function color(s: string) {
  check(/^#[0-9a-f]{6}$/i.test(s), 'Use a six-digit HEX color.')
  return s
}
export function checkSize(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  const get = (i: number) => view.getUint32(i)
  const byte = (i: number) => view.getUint8(i)
  const size = (w: number, h: number) =>
    check(
      w && h && w <= 8192 && h <= 8192 && w * h <= 12000000,
      'Use a picture up to 12 megapixels and 8,192 pixels on either side.'
    )
  if (get(0) === 0x89504e47 && get(12) === 0x49484452) return size(get(16), get(20))
  if (get(0) === 0x52494646 && get(8) === 0x57454250) {
    const chunk = get(12)
    if (chunk === 0x56503858)
      return size(
        (view.getUint32(24, true) & 0xffffff) + 1,
        (view.getUint32(27, true) & 0xffffff) + 1
      )
    if (chunk === 0x56503820)
      return size(view.getUint16(26, true) & 16383, view.getUint16(28, true) & 16383)
    if (chunk === 0x5650384c) {
      const n = view.getUint32(21, true)
      return size((n & 16383) + 1, ((n >>> 14) & 16383) + 1)
    }
  }
  if (view.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 9 < bytes.byteLength && byte(i) === 255; ) {
      const marker = byte(i + 1)
      if (marker === 255) {
        i++
        continue
      }
      if ([0xc0, 0xc1, 0xc2].includes(marker))
        return size(view.getUint16(i + 7), view.getUint16(i + 5))
      if (marker === 218) break
      i += 2 + view.getUint16(i + 2)
    }
  }
  throw new Invalid('Select a PNG, JPEG or WebP picture.')
}
const rgb = (s: string) => [1, 3, 5].map((i) => Number.parseInt(color(s).slice(i, i + 2), 16))
const light = (a: Uint8ClampedArray, i: number) =>
  0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]
export async function run({ id, other, mode, text, file, options }: Input) {
  check(typeof OffscreenCanvas !== 'undefined', 'Use a browser with worker canvas support.')
  check(file || text === demo, 'Select a picture or use the demo.')
  if (file) {
    check(file.size > 30 && file.size <= 8000000, 'Choose a picture under 8 MB.')
    checkSize(await file.arrayBuffer())
  }
  const image = file ? await createImageBitmap(file) : sample()
  const w = image.width,
    h = image.height
  if (id === 'image-data') {
    if ('close' in image) image.close()
    const entries = [
      'Width  ' + w + ' px',
      'Height  ' + h + ' px',
      'Ratio  ' + (w / h).toFixed(4),
      'Megapixels  ' + ((w * h) / 1e6).toFixed(3),
      file ? file.type + '  ' + file.size + ' bytes' : 'Generated sample'
    ]
    return options?.format === 'JSON'
      ? JSON.stringify(
          {
            width: w,
            height: h,
            aspect: w / h,
            megapixels: (w * h) / 1e6,
            bytes: file?.size ?? null
          },
          null,
          2
        )
      : entries.join('\n')
  }
  let x = w,
    y = h,
    angle = 0,
    pad = 0,
    fit = 1
  if (id === 'image-resize') {
    x = integer(other, 1, 8192)
    y = Math.max(1, Math.round((h * x) / w))
  }
  if (id === 'image-border') {
    const [n] = other.trim().split(/\s+/)
    pad = integer(n, 1, 1024)
    x += pad * 2
    y += pad * 2
  }
  if (id === 'image-avatar') x = y = Math.min(w, h)
  if (id === 'image-favicon') {
    x = y = integer(mode, 16, 512)
    fit = x / Math.max(w, h)
  }
  if (id === 'image-crop') {
    const [a, b] = mode.split(':').map(Number)
    x = Math.max(1, Math.round(Math.min(w, (h * a) / b)))
    y = Math.max(1, Math.round(Math.min(h, (w * b) / a)))
  }
  if (id === 'image-rotate') {
    angle = (Number.parseInt(mode, 10) * Math.PI) / 180
    if (mode !== '180°') {
      x = h
      y = w
    }
  }
  if (id === 'image-colors') {
    x = Math.min(w, 160)
    y = Math.min(h, 160)
  }
  if (id === 'image-ascii') {
    x = integer(other, 10, 160)
    y = Math.max(1, Math.min(240, Math.round(((x * h) / w) * 0.5)))
  }
  const c = canvas(x, y)
  const format = ['image-convert', 'image-compress'].includes(id ?? '') ? mode.toLowerCase() : 'png'
  if (format === 'jpeg' || id === 'image-border' || id === 'image-background') {
    c.fillStyle =
      format === 'jpeg'
        ? color(options?.background || '#ffffff')
        : color(other.trim().split(/\s+/).at(-1) ?? '')
    c.fillRect(0, 0, x, y)
  }
  if (id === 'image-avatar') {
    c.beginPath()
    c.arc(x / 2, y / 2, x / 2, 0, Math.PI * 2)
    c.clip()
  }
  if (id === 'image-opacity') c.globalAlpha = integer(other, 0, 100) / 100
  if (id === 'image-pixelate') {
    const n = integer(other, 1, 1024),
      small = canvas(Math.ceil(w / n), Math.ceil(h / n))
    small.drawImage(image, 0, 0, small.canvas.width, small.canvas.height)
    c.imageSmoothingEnabled = false
    c.drawImage(small.canvas, 0, 0, w, h)
  } else if (['image-resize', 'image-colors', 'image-ascii'].includes(id ?? ''))
    c.drawImage(image, 0, 0, x, y)
  else {
    c.translate(x / 2, y / 2)
    c.rotate(angle)
    c.scale(mode === 'Horizontal' ? -fit : fit, mode === 'Vertical' ? -fit : fit)
    if (id === 'image-crop' || id === 'image-avatar') {
      const anchor = (n?: string) => (n && /^\d{1,3}$/.test(n) ? Math.min(+n, 100) / 100 : 0.5)
      c.drawImage(
        image,
        -x / 2 - (w - x) * anchor(options?.focusX),
        -y / 2 - (h - y) * anchor(options?.focusY)
      )
    } else c.drawImage(image, -w / 2, -h / 2)
  }
  if ('close' in image) image.close()
  if (id === 'image-colors' || id === 'image-ascii' || id === 'image-histogram') {
    const pixels = c.getImageData(0, 0, x, y).data,
      bins: number[] = Array(16).fill(0),
      colors = new Map<string, number>()
    let ascii = ''
    for (let i = 0; i < pixels.length; i += 4) {
      const l = light(pixels, i)
      if (id === 'image-ascii') {
        ascii += '@%#*+=-:. '[Math.round((l * 9) / 255)]
        if ((i / 4 + 1) % x === 0) ascii += '\n'
        continue
      }
      if (!pixels[i + 3]) continue
      if (id === 'image-colors') {
        const key =
          '#' +
          [0, 1, 2].map((j) => ((pixels[i + j] & 240) + 8).toString(16).padStart(2, '0')).join('')
        colors.set(key, (colors.get(key) ?? 0) + 1)
      } else {
        const channel = ['Red', 'Green', 'Blue'].indexOf(options?.channel ?? '')
        bins[Math.floor((channel === -1 ? l : pixels[i + channel]) / 16)]++
      }
    }
    if (id === 'image-ascii') return ascii
    if (id === 'image-colors')
      return (
        [...colors]
          .sort((a, b) => b[1] - a[1])
          .slice(0, Math.max(1, Math.min(32, Number(options?.swatches) || 8)))
          .map(([s]) => s)
          .join('\n') || 'No visible colors'
      )
    return bins
      .map(
        (n, i) =>
          String(i * 16).padStart(3) +
          '–' +
          String(i * 16 + 15).padEnd(4) +
          '█'.repeat(Math.ceil((n * 28) / Math.max(1, ...bins))) +
          ' ' +
          n
      )
      .join('\n')
  }
  if (
    ['image-invert', 'image-threshold', 'image-tint', 'image-grayscale', 'image-sepia'].includes(
      id ?? ''
    )
  ) {
    const data = c.getImageData(0, 0, x, y),
      p = data.data
    const amount = integer(options?.strength ?? '100', 0, 100) / 100
    const limit = id === 'image-threshold' ? integer(other, 0, 255) : 0
    const [dark, bright] = id === 'image-tint' ? other.trim().split(/\s+/).map(rgb) : []
    if (id === 'image-tint') check(bright, 'Enter two HEX colors.')
    for (let i = 0; i < p.length; i += 4) {
      const l = light(p, i)
      const before0 = p[i],
        before1 = p[i + 1],
        before2 = p[i + 2]
      if (id === 'image-sepia') {
        const r = p[i],
          g = p[i + 1],
          b = p[i + 2]
        p[i] = 0.393 * r + 0.769 * g + 0.189 * b
        p[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b
        p[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b
      } else
        for (let j = 0; j < 3; j++)
          p[i + j] =
            id === 'image-invert'
              ? 255 - p[i + j]
              : id === 'image-threshold'
                ? l >= limit
                  ? 255
                  : 0
                : id === 'image-tint'
                  ? dark[j] + ((bright[j] - dark[j]) * l) / 255
                  : l
      if (amount < 1) {
        p[i] = before0 + (p[i] - before0) * amount
        p[i + 1] = before1 + (p[i + 1] - before1) * amount
        p[i + 2] = before2 + (p[i + 2] - before2) * amount
      }
    }
    c.putImageData(data, 0, 0)
  }
  const encode = (quality: number) => c.canvas.convertToBlob({ type: 'image/' + format, quality })
  let blob: Blob
  if (id === 'image-compress' && options?.goal) {
    const target = integer(options.goal, 1, 8000) * 1000
    blob = await encode(0.01)
    check(
      blob.size <= target,
      'Cannot meet that size at this resolution. Minimum quality produced ' +
        Math.ceil(blob.size / 1000) +
        ' kB. Try resizing.'
    )
    let low = 2,
      high = 100
    while (low <= high) {
      const mid = Math.floor((low + high) / 2),
        trial = await encode(mid / 100)
      if (trial.size <= target) {
        blob = trial
        low = mid + 1
      } else high = mid - 1
    }
  } else blob = await encode(id === 'image-compress' ? integer(other, 1, 100) / 100 : 0.92)
  check(blob.type === 'image/' + format, 'This browser cannot export that format. Choose PNG.')
  check(blob.size <= 8000000, 'Output exceeds 8 MB. Resize the image first.')
  const data = new Uint8Array(await blob.arrayBuffer())
  let value = ''
  for (let i = 0; i < data.length; i += 16384)
    value += String.fromCharCode(...data.subarray(i, i + 16384))
  return 'data:' + blob.type + ';base64,' + btoa(value)
}
