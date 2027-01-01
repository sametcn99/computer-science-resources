import {
  sha256,
  sha384,
  sha512,
  sha3,
  blake2b,
  blake2s,
  blake3,
  xxhash3,
  xxhash32,
  xxhash64,
  xxhash128,
  crc64
} from 'hash-wasm'
import { asset, number, guard, bytes } from './helpers'
const digest = {
  'SHA-256': sha256,
  'SHA-384': sha384,
  'SHA-512': sha512,
  'SHA3-256': (x) => sha3(x, 256),
  'SHA3-512': (x) => sha3(x, 512),
  'SHA3-224': (x) => sha3(x, 224),
  'SHA3-384': (x) => sha3(x, 384),
  BLAKE3: blake3,
  BLAKE2b: blake2b,
  BLAKE2s: blake2s,
  XXH3: xxhash3,
  XXH32: xxhash32,
  XXH64: xxhash64,
  XXH128: xxhash128,
  CRC64: crc64
}
export async function run({ file, files = [], text, id, other, mode }) {
  if (id === 'hash-manifest' || id === 'file-duplicates') {
    const input = files.length
      ? files
      : [new File([text], 'sample.txt'), new File([text], 'copy.txt')]
    const lines = [],
      groups = new Map()
    for (const f of input) {
      const data = new Uint8Array(await f.arrayBuffer())
      const hash = await digest[mode || 'BLAKE3'](data)
      const name = f.name.replace(/[\r\n\\]/g, '_')
      lines.push(hash + '  ' + name)
      const key = f.size + ' bytes · ' + hash
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(name)
    }
    if (id === 'file-duplicates')
      return {
        value:
          [...groups]
            .filter(([, list]) => list.length > 1)
            .map(([hash, list]) => hash + '\n' + list.join('\n'))
            .join('\n\n') || 'No duplicates.'
      }
    const value = lines.join('\n') + '\n'
    return { value, downloads: [asset(mode + 'SUMS.txt', value, 'text/plain')] }
  }
  const data = file ? new Uint8Array(await file.arrayBuffer()) : bytes(text)
  if (id === 'hash-multi') {
    const lines = []
    for (const [label, fn] of Object.entries(digest)) lines.push(label + '  ' + (await fn(data)))
    return { value: lines.join('\n') }
  }
  if (id === 'hash-chunks') {
    const n = number(other, 1, 16000000),
      lines = []
    guard(data.length && Math.ceil(data.length / n) <= 4000, 'Use 1 to 4,000 chunks.')
    for (let i = 0; i < data.length; i += n)
      lines.push(i + '  ' + (await digest[mode](data.subarray(i, i + n))))
    return { value: lines.join('\n') }
  }
  const hash = await digest[mode](data)
  if (id === 'hash-sri')
    return {
      value:
        'integrity="' +
        mode.toLowerCase().replace('-', '') +
        '-' +
        btoa(String.fromCharCode(...hash.match(/../g).map((x) => parseInt(x, 16)))) +
        '"'
    }
  if (id === 'hash-verify') {
    const expected = other.trim().toLowerCase()
    guard(
      expected.length === hash.length && /^[0-9a-f]+$/.test(expected),
      'Check the expected length and use hexadecimal digits.'
    )
    return { value: (hash === expected ? 'Match' : 'Mismatch') + '\n' + hash }
  }
  return { value: hash }
}
