import { init, compress, decompress } from '@bokuweb/zstd-wasm'
import { guard, number, asset, bytes } from './helpers'
function size(a) {
  const view = new DataView(a.buffer, a.byteOffset, a.byteLength)
  guard(a.length >= 6 && view.getUint32(0, true) === 0xfd2fb528, 'Choose a Zstandard frame.')
  const single = !!(a[4] & 32),
    len = [single ? 1 : 0, 2, 4, 8][a[4] >> 6],
    start = 5 + Number(!single) + [0, 1, 2, 4][a[4] & 3]
  guard(len && a.length >= start + len, 'The frame needs a declared output size.')
  const n =
    len === 1
      ? a[start]
      : len === 2
        ? view.getUint16(start, true) + 256
        : len === 4
          ? view.getUint32(start, true)
          : Number(view.getBigUint64(start, true))
  guard(n <= 16000000, 'Restored output must be under 16 MB.')
  return n
}
export async function run({ id, file, text, base, other }) {
  await init(base + 'zstd.wasm')
  const a = file ? new Uint8Array(await file.arrayBuffer()) : bytes(text)
  if (id === 'unzstd') {
    const src = file ? a : compress(bytes('Hello from CSBuddy!'))
    const n = size(src),
      out = decompress(src, { defaultHeapSize: Math.max(n, 1) })
    guard(n === out.length, 'Uncompressed size mismatch.')
    return {
      value: src.length + ' → ' + n + ' bytes',
      downloads: [asset(text.replace(/[^\w.-]/g, '_').slice(0, 100) || 'restored.bin', out)]
    }
  }
  const name = file?.name || 'text.txt'
  const downloads = [asset(name + '.zst', compress(a, id === 'zstd' ? number(other, 1, 15) : 3))]
  if (id === 'gzip-compare') {
    const stream = new Blob([a]).stream().pipeThrough(new CompressionStream('gzip'))
    downloads.push(asset(name + '.gz', await new Response(stream).arrayBuffer()))
  }
  return {
    value:
      'Source  ' +
      a.length +
      ' bytes\n' +
      downloads.map((d) => d.name + '  ' + d.blob.size + ' bytes').join('\n'),
    downloads
  }
}
