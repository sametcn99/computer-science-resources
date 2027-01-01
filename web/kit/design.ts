import { dispatch, requireInput as check } from './operation'
export function parse(s: string) {
  const value = s.trim().replace(/^#/, '')
  check(
    /^(?:[\da-f]{3}|[\da-f]{6})$/i.test(value),
    'Enter three or six HEX digits, such as #1e293b.'
  )
  const full = value.length === 3 ? [...value].map((c) => c + c).join('') : value
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
}
export function hex(rgb: number[]) {
  return '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}
function shade(a: number[], b: number[], t: number) {
  return hex(a.map((v, i) => v * (1 - t) + t * b[i]))
}
function rotate(rgb: number[], angle: number) {
  const [r, g, b] = rgb,
    min = Math.min(...rgb),
    max = Math.max(...rgb),
    c = max - min
  if (!c) return hex(rgb)
  const h =
    ((max === r ? (g - b) / c : max === g ? 2 + (b - r) / c : 4 + (r - g) / c) + 6 + angle / 60) % 6
  const x = c * (1 - Math.abs((h % 2) - 1))
  return hex(
    [
      [c, x, 0],
      [x, c, 0],
      [0, c, x],
      [0, x, c],
      [x, 0, c],
      [c, 0, x]
    ][Math.floor(h)].map((n) => n + min)
  )
}
function colors(s: string) {
  const list = s.trim().split(/[,\s]+/)
  check(list.length >= 2 && list.length <= 64, 'Enter 2 to 64 HEX colors.')
  return list.map((v) => hex(parse(v)))
}
export function light(s: string) {
  const [r, g, b] = parse(s)
    .map((n) => n / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const run = dispatch({
  contrast: ({ text, other }) => {
    const a = light(text),
      b = light(other),
      ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    return [
      hex(parse(text)) + ' on ' + hex(parse(other)),
      ratio.toFixed(3) + ':1',
      'Normal text   ' + (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Below AA'),
      'Large text    ' + (ratio >= 4.5 ? 'AAA' : ratio >= 3 ? 'AA' : 'Below AA')
    ].join('\n')
  },
  palette: ({ text, mode }) =>
    (mode === 'Triadic'
      ? [0, 120, 240]
      : mode === 'Square'
        ? [0, 90, 180, 270]
        : mode === 'Analogous'
          ? [-60, -30, 0, 30, 60]
          : [0, 180]
    )
      .map((h) => rotate(parse(text), h))
      .join('\n'),
  mix: ({ text, other, mode, options }) => {
    const share = Number(options?.share ?? parseInt(mode, 10))
    check(share >= 0 && share <= 100, 'Choose a share from 0 to 100.')
    return shade(parse(text), parse(other), share / 100)
  },
  shades: ({ text }) =>
    Array.from({ length: 11 }, (_, i) =>
      shade(parse(text), Array(3).fill(i < 5 ? 255 : 0), Math.abs(i - 5) / 6)
    ).join('\n'),
  gradient: ({ text, mode, options }) =>
    (mode === 'Radial'
      ? 'radial-gradient(circle, '
      : 'linear-gradient(' +
        (options?.angle && /^\d{1,3}$/.test(options.angle)
          ? options.angle + 'deg'
          : mode === 'Diagonal'
            ? '135deg'
            : mode.toLowerCase()) +
        ', ') +
    colors(text).join(', ') +
    ')',
  variables: ({ text, other }) => {
    check(
      /^[a-z][a-z0-9_-]{0,49}$/i.test(other),
      'Enter a short CSS identifier beginning with a letter.'
    )
    return (
      ':root {\n' +
      colors(text)
        .map((v, i) => '  --' + other + '-' + (i + 1) * 100 + ': ' + v + ';')
        .join('\n') +
      '\n}'
    )
  },
  shadow: ({ text, mode }) =>
    'box-shadow: ' +
    (mode === 'Small'
      ? '0 2px 5px '
      : mode === 'Large'
        ? '0 18px 42px '
        : mode === 'Glow'
          ? '0 0 32px '
          : '0 6px 18px ') +
    hex(parse(text)) +
    (mode === 'Glow' ? 'aa' : '55') +
    ';',
  border: ({ text }) => {
    const radii = text.trim().split(/\s+/)
    check(
      radii.length <= 4 && radii.every((s) => /^(0|\d{1,4}(?:\.\d+)?(?:px|%|rem))$/.test(s)),
      'Use one to four CSS lengths in px, rem or %.'
    )
    return 'border-radius: ' + radii.join(' ') + ';'
  }
})
