import qr from 'qrcode-generator'
import { type Operation, requireInput } from './operation'
qr.stringToBytes = (s) => [...new TextEncoder().encode(s)]
export const run: Operation = ({ text, mode, options }) => {
  requireInput(
    text && qr.stringToBytes(text).length <= 1000,
    'Enter 1 to 1,000 bytes of UTF-8 text.'
  )
  const code = qr(0, mode === 'High' ? 'H' : mode === 'Low' ? 'L' : 'M')
  code.addData(text, 'Byte')
  code.make()
  const cell = Number(options?.scale ?? 6),
    margin = Number(options?.margin ?? 4)
  requireInput(
    Number.isInteger(cell) &&
      cell >= 2 &&
      cell <= 12 &&
      Number.isInteger(margin) &&
      margin >= 0 &&
      margin <= 12,
    'Use a module size from 2–12 and a margin from 0–12.'
  )
  if (options?.format !== 'SVG') return code.createDataURL(cell, cell * margin)
  const fg = options.foreground ?? '#000000',
    bg = options.background ?? '#ffffff'
  requireInput(
    [fg, bg].every((v) => /^#[0-9a-f]{6}$/i.test(v)) && fg !== bg,
    'Choose two distinct HEX colors.'
  )
  const n = code.getModuleCount(),
    size = n + 2 * margin
  let path = ''
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (code.isDark(y, x)) path += 'M' + (x + margin) + ' ' + (y + margin) + 'h1v1h-1z'
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '" width="' +
    cell * size +
    '" height="' +
    cell * size +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' +
    bg +
    '"/><path d="' +
    path +
    '" fill="' +
    fg +
    '"/></svg>'
  return 'data:image/svg+xml;base64,' + btoa(svg)
}
