import { type Operation, requireInput } from './operation'
export function color(r: number, g: number, b: number, a: number) {
  const hex = [r, g, b, ...(a === 255 ? [] : [a])]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
  const [red, green, blue] = [r / 255, g / 255, b / 255]
  const hi = Math.max(red, green, blue),
    lo = Math.min(red, green, blue),
    delta = hi - lo
  const light = (hi + lo) / 2
  const saturation = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0
  const angle =
    delta === 0
      ? 0
      : hi === red
        ? (green - blue) / delta
        : hi === green
          ? 2 + (blue - red) / delta
          : 4 + (red - green) / delta
  const hue = Number(((angle * 60 + 360) % 360).toFixed(2))
  const alpha = a === 255 ? '' : ' / ' + Number((a / 255).toFixed(3))
  return [
    '#' + hex,
    'rgb(' + [r, g, b].join(' ') + alpha + ')',
    'hsl(' +
      hue +
      ' ' +
      Number((saturation * 100).toFixed(2)) +
      '% ' +
      Number((light * 100).toFixed(2)) +
      '%' +
      alpha +
      ')'
  ].join('\n')
}
export const run: Operation = ({ text }) => {
  const input = text.trim()
  requireInput(
    /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.%,\s/+a-z-]+\))$/i.test(input) && input.length <= 120,
    'Use a HEX, RGB or HSL color.'
  )
  const ctx = new OffscreenCanvas(1, 1).getContext('2d')
  requireInput(ctx, 'Color conversion is unavailable in this browser.')
  ctx.fillStyle = '#010203'
  ctx.fillStyle = input
  const one = ctx.fillStyle
  ctx.fillStyle = '#040506'
  ctx.fillStyle = input
  requireInput(one === ctx.fillStyle, 'Invalid color value.')
  // Read the normalized color string first to retain RGB for transparent colors.
  const rgba = String(one).match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/)
  if (rgba) return color(+rgba[1], +rgba[2], +rgba[3], Math.round(Number(rgba[4] ?? 1) * 255))
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return color(r, g, b, a)
}
