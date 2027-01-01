import init, * as p from '@silvia-odwyer/photon'
import { asset, canvas, guard, number, picture, png } from './helpers'

function rgb(s) {
  guard(/^#[0-9a-f]{6}$/i.test(s), 'Enter two colors like #142538 #ffd492.')
  return new p.Rgb(
    ...s
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16))
  )
}
export async function run({ file, base, text, id, mode, other, options }) {
  const ctx = await picture(file)
  const { width: w, height: h } = ctx.canvas
  guard(
    w >= 8 && h >= 8 && w * h <= 4000000,
    'Use at least 8 pixels per side and up to 4 megapixels.'
  )
  await init({ module_or_path: base + 'photon_rs_bg.wasm' })
  const img = new p.PhotonImage(new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer), w, h)
  const value = (min, max, integer = true) => number(text, min, max, integer)
  const triple = (lo, hi, int = true) => {
    const a = text.trim().split(/[,\s]+/)
    guard(a.length === 3, 'Use three numbers for red, green and blue.')
    return a.map((s) => number(s, lo, hi, int))
  }
  const channel = ['Red', 'Green', 'Blue'].indexOf(mode)
  const horizontal = mode === 'Horizontal'
  let out = img,
    name = id
  const fixed = {
    'image-sharpen': p.sharpen,
    'image-denoise': p.noise_reduction,
    'image-emboss': p.emboss,
    'image-normalize': p.normalize,
    'image-halftone': p.halftone,
    'image-solarize': p.solarize,
    'image-channel': [p.r_grayscale, p.g_grayscale, p.b_grayscale][channel],
    'image-film': {
      Golden: p.golden,
      Lofi: p.lofi,
      Cali: p.cali,
      Dramatic: p.dramatic,
      Firenze: p.firenze,
      Obsidian: p.obsidian,
      'Pastel pink': p.pastel_pink
    }[mode],
    'image-edge': {
      Sobel: p.sobel_global,
      Horizontal: p.sobel_horizontal,
      Vertical: p.sobel_vertical,
      Laplace: p.laplace,
      Prewitt: p.prewitt_horizontal
    }[mode],
    'image-lines': {
      Horizontal: p.detect_horizontal_lines,
      Vertical: p.detect_vertical_lines,
      '45°': p.detect_45_deg_lines,
      '135°': p.detect_135_deg_lines
    }[mode],
    'image-swap': {
      'Red ↔ blue': (i) => p.swap_channels(i, 0, 2),
      'Red ↔ green': (i) => p.swap_channels(i, 0, 1),
      'Green ↔ blue': (i) => p.swap_channels(i, 1, 2)
    }[mode]
  }
  if (Object.hasOwn(fixed, id)) {
    fixed[id](img)
    name = text.replace(/[^\w-]+/g, '_').slice(0, 60) || id
  } else
    switch (id) {
      case 'image-gamma':
        p.gamma_correction(img, ...triple(0.1, 5, false))
        break
      case 'image-channels':
        p.alter_channels(img, ...triple(-255, 255))
        break
      case 'image-shift':
        p.offset(img, channel, value(1, Math.min(100, w - 1, h - 1)))
        break
      case 'image-hue':
        ;({ HSL: p.hue_rotate_hsl, HSV: p.hue_rotate_hsv, LCh: p.hue_rotate_lch })[mode](
          img,
          value(0, 360)
        )
        break
      case 'image-blur':
        p.gaussian_blur(img, value(1, Math.min(30, w - 1, h - 1)))
        break
      case 'image-contrast':
        p.adjust_contrast(img, value(-100, 100))
        break
      case 'image-brightness':
        p.adjust_brightness(img, value(-100, 100))
        break
      case 'image-saturation':
      case 'image-lightness': {
        const n = value(-100, 100) / 100
        const fn =
          id === 'image-saturation'
            ? n > 0
              ? p.saturate_hsl
              : p.desaturate_hsl
            : n > 0
              ? p.lighten_hsl
              : p.darken_hsl
        fn(img, Math.abs(n))
        break
      }
      case 'image-duotone': {
        const parts = text.trim().split(/\s+/)
        guard(parts.length === 2, 'Enter two six-digit HEX colors.')
        p.duotone(img, ...parts.map(rgb))
        break
      }
      case 'image-seams': {
        guard(w * h <= 1000000, 'Use up to one megapixel for seam carving.')
        out = p.seam_carve(img, w - value(1, Math.min(60, w - 2)), h)
        break
      }
      case 'image-stripes':
        ;(horizontal ? p.horizontal_strips : p.vertical_strips)(
          img,
          value(1, Math.min(100, Math.floor((horizontal ? h : w) / 3)))
        )
        break
      case 'image-oil':
        p.oil(img, value(1, 5), 25)
        break
      case 'image-shear':
        out = (horizontal ? p.shearx : p.sheary)(img, value(-1, 1, false))
        break
      case 'image-dither':
        p.dither(img, value(1, 7))
        break
      case 'image-posterize':
        p.grayscale_shades(img, value(2, 255))
        break
      case 'image-watermark': {
        guard(/^[ -~]{1,80}$/.test(text), 'Use 1–80 printable ASCII characters.')
        const size = number(other, 6, Math.min(300, h - 2))
        const pad = Math.min(12, Math.floor((h - size) / 2), Math.floor(w / 8))
        const draw = mode === 'Outlined' ? p.draw_text_with_border : p.draw_text
        draw(
          img,
          text,
          pad,
          options?.position === 'Top'
            ? pad
            : options?.position === 'Middle'
              ? Math.floor((h - size) / 2)
              : Math.max(0, h - size - pad),
          size
        )
        break
      }
      default:
        throw Error('Unknown image operation.')
    }
  const width = out.get_width(),
    height = out.get_height(),
    result = canvas(width, height)
  const pixels = new Uint8ClampedArray(out.get_raw_pixels())
  if (Object.hasOwn(fixed, id) && options?.strength !== undefined) {
    const amount = number(options.strength, 0, 100) / 100
    const before = ctx.getImageData(0, 0, width, height).data
    for (let i = 0; i < pixels.length; i++) pixels[i] = before[i] + (pixels[i] - before[i]) * amount
  }
  result.putImageData(new ImageData(pixels, width, height), 0, 0)
  if (out !== img) out.free()
  img.free()
  return {
    value: width + ' × ' + height + ' px · PNG',
    downloads: [asset(name + '.png', await png(result), 'image/png')]
  }
}
