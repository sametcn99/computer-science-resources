import wabt from 'wabt'
import { asset, guard, json } from './helpers'
export async function run({ text, file, id, mode }) {
  const w = await wabt()
  if (id.startsWith('wat-')) {
    const m = w.parseWat('source.wat', text)
    m.resolveNames()
    m.validate()
    if (id === 'wat-validate') return { value: 'Valid WebAssembly text.' }
    if (id === 'wat-format')
      return { value: m.toText({ foldExprs: mode === 'Folded', inlineExport: false }) }
    const { buffer } = m.toBinary({})
    m.destroy()
    if (id === 'wat-base64') {
      guard(buffer.length < 720000, 'Use a smaller module.')
      return { value: btoa(Array.from(buffer, (n) => String.fromCharCode(n)).join('')) }
    }
    return {
      value:
        buffer.length +
        ' bytes\n' +
        Array.from(buffer.slice(0, 200), (n) => n.toString(16).padStart(2, '0')).join(' '),
      downloads: [asset('module.wasm', buffer, 'application/wasm')]
    }
  }
  guard(!file || file.size <= 4000000, 'Use a module up to 4 MB.')
  const data = file
    ? new Uint8Array(await file.arrayBuffer())
    : Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0))
  if (id === 'wasm-sections' || id === 'wasm-compact') {
    guard(WebAssembly.validate(data), 'Use a valid WebAssembly binary.')
    const parts = [data.subarray(0, 8)],
      lines = []
    const names = [
      'Custom',
      'Types',
      'Imports',
      'Functions',
      'Tables',
      'Memories',
      'Globals',
      'Exports',
      'Start',
      'Elements',
      'Code',
      'Data',
      'Data count',
      'Tags'
    ]
    for (let i = 8; i < data.length; ) {
      guard(lines.length < 4096, 'Too many sections.')
      const start = i,
        kind = data[i++]
      let length = 0,
        shift = 0
      do {
        guard(shift <= 28 && i < data.length, 'Invalid section length.')
        length += (data[i] & 127) * 2 ** shift
        shift += 7
      } while (data[i++] & 128)
      i += length
      guard(i <= data.length, 'Invalid section.')
      lines.push(start + '  ' + (names[kind] ?? kind) + '  ' + length + ' bytes')
      if (kind) parts.push(data.subarray(start, i))
    }
    if (id === 'wasm-sections') return { value: lines.join('\n') || 'Empty module.' }
    const out = await new Blob(parts).arrayBuffer()
    guard(WebAssembly.validate(out), 'Could not validate stripped module.')
    return {
      value: data.length + ' → ' + out.byteLength + ' bytes',
      downloads: [asset('stripped.wasm', out, 'application/wasm')]
    }
  }
  if (id === 'wasm-check') {
    if (!WebAssembly.validate(data)) return { value: 'Invalid or unsupported WebAssembly module.' }
    const mod = await WebAssembly.compile(data)
    return {
      value:
        'Valid WebAssembly\n' +
        json({ imports: WebAssembly.Module.imports(mod), exports: WebAssembly.Module.exports(mod) })
    }
  }
  const m = w.readWasm(data, { readDebugNames: true })
  m.validate()
  m.generateNames()
  m.applyNames()
  const value = m.toText({ foldExprs: false, inlineExport: false })
  m.destroy()
  return { value, downloads: [asset('source.wat', value)] }
}
