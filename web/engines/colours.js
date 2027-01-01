import {
  converter,
  parse,
  formatCss,
  formatHex,
  formatHex8,
  differenceCiede2000,
  colorsNamed,
  filterDeficiencyProt,
  filterDeficiencyDeuter,
  filterDeficiencyTrit,
  filterGrayscale,
  inGamut,
  wcagContrast,
  oklch,
  interpolate,
  blend
} from 'culori'
import { asset, guard, number, json } from './helpers'
function decode(s) {
  const c = parse(s)
  guard(c, 'Enter valid CSS colors.')
  return c
}
function svg(colors) {
  const rows = colors.map((c, i) => {
    const hex = formatHex(c)
    return (
      '<rect x="0" y="' +
      i * 40 +
      '" width="150" height="40" fill="' +
      hex +
      '"/><text x="164" y="' +
      (26 + i * 40) +
      '" font-family="monospace" font-size="16" fill="#192233">' +
      hex +
      '</text>'
    )
  })
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="' +
    rows.length * 40 +
    '"><rect width="100%" height="100%" fill="white"/>' +
    rows.join('') +
    '</svg>'
  )
}
function terminal() {
  const list = []
  for (const r of [0, 95, 135, 175, 215, 255])
    for (const g of [0, 95, 135, 175, 215, 255])
      for (const b of [0, 95, 135, 175, 215, 255]) list.push('rgb(' + r + ' ' + g + ' ' + b + ')')
  for (let i = 8; i <= 238; i += 10) list.push('rgb(' + [i, i, i].join(' ') + ')')
  return list.map((s, i) => [String(i + 16), s])
}
export async function run({ id, text, mode, other }) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  guard(lines.length && lines.length <= 64, 'Enter 1–64 colors, one per line.')
  if (mode === 'RGB565 to CSS')
    return {
      value: lines
        .map((s) => {
          guard(/^(?:0x)?[a-f\d]{4}$/i.test(s), 'Use four hexadecimal digits for each color.')
          const n = parseInt(s, 16)
          return formatHex({
            mode: 'rgb',
            r: (n >> 11) / 31,
            g: ((n >> 5) & 63) / 63,
            b: (n & 31) / 31
          })
        })
        .join('\n')
    }
  const colors = lines.map(decode)
  const hex = colors.map(formatHex)
  const space = mode.toLowerCase()
  const swatches = (items) => ({
    value: items.map(formatHex).join('\n'),
    downloads: [asset('palette.svg', svg(items), 'image/svg+xml')]
  })
  if (id === 'color-spaces')
    return {
      value: colors
        .map((c) =>
          space === 'hex'
            ? c.alpha < 1
              ? formatHex8(c)
              : formatHex(c)
            : formatCss(converter(space)(c))
        )
        .join('\n')
    }
  guard(
    colors.every((c) => c.alpha === undefined || c.alpha === 1),
    'Use opaque colors.'
  )
  switch (id) {
    case 'color-distance':
      guard(colors.length === 1, 'Enter a single first color.')
      return { value: 'ΔE00  ' + differenceCiede2000()(colors[0], decode(other)).toFixed(4) }
    case 'color-gamut':
      return {
        value: colors
          .map(
            (c, i) =>
              lines[i] +
              '  ' +
              (['rgb', 'p3', 'rec2020'].filter((m) => inGamut(m)(c)).join(', ') ||
                'outside all three')
          )
          .join('\n')
      }
    case 'color-blind':
      return swatches(
        colors.map(
          {
            Protanopia: filterDeficiencyProt,
            Deuteranopia: filterDeficiencyDeuter,
            Tritanopia: filterDeficiencyTrit,
            Achromatopsia: filterGrayscale
          }[mode](1)
        )
      )
    case 'color-sort': {
      const k = { Hue: 'h', Chroma: 'c', Lightness: 'l' }[mode]
      return swatches(colors.sort((a, b) => (oklch(a)[k] ?? 0) - (oklch(b)[k] ?? 0)))
    }
    case 'palette-svg':
      return swatches(colors)
    case 'palette-tokens': {
      const key = other.trim()
      guard(/^[a-z][\w-]{0,40}$/i.test(key), 'Use a short CSS token prefix.')
      const pairs = hex.map((v, i) => [key + '-' + (i + 1) * 100, v])
      return {
        value:
          mode === 'JSON'
            ? json(Object.fromEntries(pairs))
            : mode === 'Sass'
              ? pairs.map(([k, v]) => '$' + k + ': ' + v + ';').join('\n')
              : '@theme {\n' +
                pairs.map(([k, v]) => '  --color-' + k + ': ' + v + ';').join('\n') +
                '\n}'
      }
    }
    case 'color-matrix':
      return {
        value: [
          '\t' + hex.join('\t'),
          ...hex.map((a) => [a, ...hex.map((b) => wcagContrast(a, b).toFixed(2))].join('\t'))
        ].join('\n')
      }
    case 'color-name':
    case 'color-ansi': {
      const list = id === 'color-name' ? Object.keys(colorsNamed).map((k) => [k, k]) : terminal(),
        distance = differenceCiede2000()
      return {
        value: colors
          .map((c) => {
            let best = Infinity,
              result
            for (const [name, item] of list) {
              const diff = distance(c, item)
              if (diff < best) {
                best = diff
                result = name + '  ' + formatHex(item)
              }
            }
            return formatHex(c) + ' → ' + result
          })
          .join('\n')
      }
    }
    case 'color-rgb565':
      return {
        value: hex
          .map((s) => {
            const n = parseInt(s.slice(1), 16)
            return (
              '0x' +
              (((n >> 8) & 0xf800) | ((n >> 5) & 0x7e0) | ((n >> 3) & 31))
                .toString(16)
                .padStart(4, '0')
            )
          })
          .join('\n')
      }
    default: {
      guard(colors.length === 2, 'Use exactly two colors.')
      if (id === 'color-blend') return swatches([blend(colors, space)])
      const n = number(other, 0, 100, false)
      return {
        value:
          'color-mix(in ' +
          (space === 'rgb' ? 'srgb' : space) +
          ', ' +
          lines[0] +
          ' ' +
          n +
          '%, ' +
          lines[1] +
          ')\n' +
          formatHex(interpolate(colors, space)(1 - n / 100))
      }
    }
  }
}
