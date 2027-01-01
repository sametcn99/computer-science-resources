import init, {
  compress,
  DecompressStream
} from '../../node_modules/brotli-wasm/pkg.web/brotli_wasm.js'
import { bytes, guard, asset, number } from './helpers'
export async function run({ file, text, base, id, other }) {
  await init(base + 'brotli_wasm_bg.wasm')
  if (id === 'unbrotli') {
    const data = file
      ? new Uint8Array(await file.arrayBuffer())
      : compress(bytes('Hello, CSBuddy!'))
    const stream = new DecompressStream(),
      chunks = []
    let at = 0,
      size = 0
    while (true) {
      const part = stream.decompress(data.subarray(at, at + 65536), 65536)
      const { buf, input_offset: consumed, code } = part
      part.free()
      size += buf.length
      at += consumed
      guard(size <= 16000000, 'Expanded data exceeds 16 MB.')
      chunks.push(buf)
      if (code === 1) {
        guard(at === data.length, 'Trailing bytes after Brotli stream.')
        break
      }
      guard(
        (consumed || buf.length) && (code !== 2 || at < data.length),
        'Invalid or incomplete Brotli stream.'
      )
    }
    stream.free()
    return {
      value: size + ' bytes restored',
      downloads: [
        asset(text.replace(/[^\w.-]/g, '_').slice(0, 100) || 'restored.bin', new Blob(chunks))
      ]
    }
  }
  const src = file ? new Uint8Array(await file.arrayBuffer()) : bytes(text)
  const out = compress(src, { quality: number(other, 0, 9) })
  const name = file?.name ?? 'text.txt'
  const downloads = [asset(name + '.br', out)]
  if (id === 'brotli-budget') {
    const gz = await new Response(
      new Blob([src]).stream().pipeThrough(new CompressionStream('gzip'))
    ).arrayBuffer()
    downloads.push(asset(name + '.gz', gz))
  }
  return {
    value:
      'Raw  ' +
      src.length +
      ' bytes\n' +
      downloads.map((d) => d.name + '  ' + d.blob.size + ' bytes').join('\n'),
    downloads
  }
}
