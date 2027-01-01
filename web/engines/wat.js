import wabt from 'wabt'
import { asset, guard, json } from './helpers'
export async function run({ text, file, id }) {
  const w = await wabt()
  if (id === 'wat-wasm') {
    const m = w.parseWat('source.wat', text)
    m.resolveNames()
    m.validate()
    const { buffer } = m.toBinary({})
    m.destroy()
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
