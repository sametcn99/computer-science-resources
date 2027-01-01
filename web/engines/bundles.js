import { zipSync } from 'fflate'
import { guard, asset, bytes, number } from './helpers'
function hex(s) {
  const plain = s.replace(/\s/g, '')
  guard(/^(?:[\da-f]{2})+$/i.test(plain), 'Enter complete hexadecimal byte pairs.')
  return Uint8Array.from(plain.match(/../g), (v) => parseInt(v, 16))
}
function save(data, name = 'result.bin', type) {
  const item = asset(name, data, type)
  return { value: name + ' · ' + item.blob.size + ' bytes', downloads: [item] }
}
function archive(items, compress = true) {
  return save(zipSync(items, { level: compress ? 5 : 0 }), 'files.zip', 'application/zip')
}
function firstMatches(data, term) {
  // KMP keeps long repeated prefixes linear even on large files.
  const prefix = new Uint32Array(term.length)
  for (let i = 1, j = 0; i < term.length; i++) {
    while (j && term[i] !== term[j]) j = prefix[j - 1]
    if (term[i] === term[j]) j++
    prefix[i] = j
  }
  let count = 0
  const offsets = []
  for (let i = 0, j = 0; i < data.length; i++) {
    while (j && data[i] !== term[j]) j = prefix[j - 1]
    if (data[i] === term[j]) j++
    if (j === term.length) {
      if (++count <= 1000) offsets.push(i + 1 - j)
      j = prefix[j - 1]
    }
  }
  return count + ' matches · first 1,000 offsets\n' + offsets.join(', ')
}
export async function run({ file, files = [], text, id, mode, other }) {
  const data = file ? new Uint8Array(await file.arrayBuffer()) : bytes(text)
  const items = Object.create(null)
  const list = files.length
    ? files
    : [new File([text], 'first.txt'), new File([text + '!'], 'second.txt')]
  switch (id) {
    case 'zip-create':
      for (const f of list) {
        guard(
          !/[\\/:\p{Cc}]/u.test(f.name) &&
            !['.', '..', '__proto__', 'constructor', 'prototype'].includes(f.name) &&
            !Object.hasOwn(items, f.name),
          'Use unique, plain filenames.'
        )
        items[f.name] = new Uint8Array(await f.arrayBuffer())
      }
      return archive(items, mode === 'Compress')
    case 'file-split': {
      const n = number(other, 1, 16000000)
      guard(data.length && Math.ceil(data.length / n) <= 256, 'Use between 1 and 256 parts.')
      for (let i = 0; i < data.length; i += n)
        items['part-' + String(i / n + 1).padStart(3, '0') + '.bin'] = data.subarray(i, i + n)
      return archive(items, false)
    }
    case 'file-join':
      guard(list.length >= 2, 'Select at least two files.')
      return save(new Blob(list.flatMap((f, i) => (mode === 'Line feed' && i ? ['\n', f] : [f]))))
    case 'file-compare': {
      guard(list.length === 2, 'Select two files together.')
      const b = new Uint8Array(await list[1].arrayBuffer()),
        changes = []
      let count = 0
      for (let i = 0; i < Math.max(data.length, b.length); i++)
        if (data[i] !== b[i] && ++count <= 1000)
          changes.push(i + '  ' + (data[i] ?? '–') + ' → ' + (b[i] ?? '–'))
      return { value: count + ' different bytes\n' + changes.join('\n') }
    }
    case 'file-array': {
      guard(data.length && data.length <= 100000, 'Use 1 to 100,000 bytes.')
      const literal = Array.from(data, (n) => '0x' + n.toString(16).padStart(2, '0')).join(', ')
      return {
        value: {
          JavaScript: 'new Uint8Array([' + literal + '])',
          C: 'const unsigned char data[] = {' + literal + '};',
          Python: 'bytes([' + literal + '])',
          Rust: 'let data: &[u8] = &[' + literal + '];'
        }[mode]
      }
    }
    case 'file-search': {
      guard(other.length, 'Enter a search sequence.')
      return { value: firstMatches(data, mode === 'Hex' ? hex(other) : bytes(other)) }
    }
    case 'charset': {
      const value = new TextDecoder(mode, { fatal: true }).decode(data)
      return {
        value: value.slice(0, 50000) || 'Empty file',
        summary: 'Preview up to 50,000 characters',
        downloads: [asset('decoded.txt', value, 'text/plain')]
      }
    }
    case 'hex-file':
      return save(hex(text))
    case 'gzip-open': {
      const src =
        file ?? new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip')))
      const reader = (file ? file.stream() : src.body)
        .pipeThrough(new DecompressionStream('gzip'))
        .getReader()
      const chunks = []
      let n = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        n += value.length
        guard(n <= 16000000, 'Expanded output exceeds 16 MB.')
        chunks.push(value)
      }
      return save(new Blob(chunks), text.replace(/[^\w.-]/g, '_').slice(0, 100) || 'restored.bin')
    }
    default: {
      const [pos, ...parts] = other.trim().split(/\s+/)
      const start = number(pos, 0, data.length - 1)
      if (id === 'file-slice')
        return save(data.slice(start, start + number(parts.join(' '), 1, data.length - start)))
      const chunk = hex(parts.join(''))
      guard(chunk.length + start <= data.length, 'The replacement extends beyond the file.')
      data.set(chunk, start)
      return save(data)
    }
  }
}
