import previewRules from '../../data/catalog-settings/preview.json'
import { maxUrlLength } from '../download'
import { parse } from 'tldts'
import { Parser } from 'htmlparser2'
import decodeIco from 'decode-ico'
import sharp, { type Sharp } from 'sharp'

export { domain, download, publicAddress } from '../download'

export function fallbackIcon(host: string) {
  // Only public catalog hostnames go to the fallback provider, never paths or queries.
  const { domain, isIcann } = parse(host)
  if (isIcann && domain)
    return 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host)
}

function clean(text: string | undefined, limit: number) {
  const value = text?.replace(/[\p{Cf}\p{Cc}\s]+/gu, ' ').trim()
  if (
    !value ||
    /[<>�]|\b(redirecting|sign in|not a bot|captcha|just a moment|access denied|attention required|domain for sale|verify you are human|sign in to continue|page not found|404 not found|site not found|forbidden|casino|judi slot|togel|buy this domain|please wait|security checkpoint|enable javascript)\b/i.test(
      value
    )
  )
    return
  return value.length <= limit ? value : value.slice(0, limit - 1).replace(/\s+\S*$/, '') + '…'
}
export function parseHead(html: string, url: URL, name?: string) {
  const tags = new Map<string, string>()
  const icons: { link: URL; size: number }[] = []
  let inTitle = false,
    title = '',
    done = false,
    base = url
  new Parser({
    onopentag(name, attrs) {
      if (name === 'body') done = true
      if (done) return
      if (name === 'title') inTitle = true
      if (name === 'meta' && attrs.content) {
        const key = (attrs.property || attrs.name || '').toLowerCase()
        if (!tags.has(key)) tags.set(key, attrs.content)
      }
      if (attrs.href && attrs.href.length <= maxUrlLength && URL.canParse(attrs.href, base)) {
        const link = new URL(attrs.href, base)
        if (link.href.length > maxUrlLength || link.protocol !== 'https:') return
        if (name === 'base') base = link
        if (
          name === 'link' &&
          /(?:^|\s)(?:apple-touch-icon(?:-precomposed)?|icon)(?:\s|$)/i.test(attrs.rel) &&
          !/\.svg$/i.test(link.pathname)
        ) {
          icons.push({
            link,
            size: parseInt(attrs.sizes, 10) || (/apple/i.test(attrs.rel) ? 180 : 16)
          })
        }
      }
    },
    ontext(text) {
      if (inTitle && !done) title += text
    },
    onclosetag(name) {
      if (name === 'title') inTitle = false
      if (name === 'head') done = true
    }
  }).end(html)
  const heading = clean(tags.get('og:title') || tags.get('twitter:title') || title, 110)
  const description = clean(
    tags.get('og:description') || tags.get('description') || tags.get('twitter:description'),
    200
  )
  if (
    /\b(sportsbook|betting|casino|judi slot|togel|domain for sale|buy this domain)\b/i.test(
      [title, heading, description].join(' ')
    )
  )
    return { preview: null, links: [], blocked: true }
  const site = clean(tags.get('og:site_name'), 55)
  const generic = previewRules.ignoredTitles.includes(heading?.toLowerCase() ?? '')
  const wrongTitle =
    previewRules.requireResourceName.includes(url.hostname) &&
    name !== undefined &&
    !heading?.toLowerCase().includes(name.toLowerCase())
  const preview = heading && !generic && !wrongTitle ? { title: heading, description, site } : null
  icons.sort((a, b) => Math.abs(80 - a.size) - Math.abs(80 - b.size))
  const links = new Set(icons.map((i) => i.link.href).slice(0, 2))
  links.add(new URL('/favicon.ico', url).href)
  return { preview, links: [...links] }
}

export async function optimizeIcon(bytes: Uint8Array) {
  let image: Sharp | undefined
  let view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) === 65536) {
    const count = view.getUint16(4, true)
    if (!count || count > 16) throw Error('Too many frames')
    // Validate embedded bitmap dimensions before handing ICO frames to the decoder.
    for (let i = 0; i < count; i++) {
      const offset = view.getUint32(18 + i * 16, true)
      if (
        view.getBigUint64(offset) !== 0x89504e470d0a1a0an &&
        (view.getUint32(offset + 4, true) > 256 || view.getUint32(offset + 8, true) > 512)
      )
        throw Error('Oversize frame')
    }
    const frame = decodeIco(bytes).sort(
      (a, b) => Math.abs(64 - a.width) - Math.abs(64 - b.width)
    )[0]
    if (frame.type === 'bmp')
      image = sharp(frame.data, { raw: { width: frame.width, height: frame.height, channels: 4 } })
    else {
      bytes = frame.data
      view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }
  }
  if (!image) {
    const magic = view.getUint32(0)
    if (
      magic !== 0x89504e47 &&
      magic !== 0x52494646 &&
      magic !== 0x47494638 &&
      view.getUint16(0) !== 0xffd8
    )
      throw Error('Unsupported image')
    image = sharp(bytes, { limitInputPixels: 1024 * 1024 })
  }
  const { width, height } = await image.metadata()
  if (Math.min(width, height) < 12 || Math.max(width, height) > Math.min(width, height) * 2)
    throw Error('Invalid dimensions')
  const pixels = await image
    .resize(64, 64, { fit: 'contain', background: '#0000' })
    .ensureAlpha()
    .raw()
    .toBuffer()
  let visible = 0,
    dark = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] <= 64) continue
    visible++
    if (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2] < 95) dark++
  }
  if (visible < 100) throw Error('Invisible icon')
  const icon = sharp(pixels, { raw: { width: 64, height: 64, channels: 4 } })
  if (visible < 3900 && dark / visible > 0.68) {
    const background = '#f1f3f5'
    icon
      .resize(54, 54)
      .flatten({ background })
      .extend({ top: 5, bottom: 5, left: 5, right: 5, background })
  }
  return icon.webp({ quality: 86 }).toBuffer()
}
