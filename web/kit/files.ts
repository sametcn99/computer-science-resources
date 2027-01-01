import { type Input, requireInput as check, Invalid } from './operation'
function hex(n: number, w = 2) {
  return n.toString(16).padStart(w, '0')
}
function b64(data: Uint8Array) {
  let value = ''
  for (let i = 0; i < data.length; i += 16384)
    value += String.fromCharCode(...data.subarray(i, i + 16384))
  return btoa(value)
}
export function signature(a: string) {
  const formats: Record<string, string> = {
    '89504e470d0a1a0a': 'PNG',
    ffd8ff: 'JPEG',
    '47494638': 'GIF',
    '25504446': 'PDF',
    '504b0304': 'ZIP container',
    '1f8b': 'gzip',
    '424d': 'BMP',
    '664c6143': 'FLAC',
    '4f676753': 'Ogg',
    '0061736d': 'WebAssembly',
    '53514c69746520666f726d6174203300': 'SQLite',
    '774f4646': 'WOFF',
    '774f4632': 'WOFF2',
    '494433': 'ID3 audio'
  }
  if (a.startsWith('52494646') && a.slice(16, 24) === '57454250') return 'WebP'
  return Object.entries(formats).find(([prefix]) => a.startsWith(prefix))?.[1] ?? 'Unknown'
}
export async function run({ text, other, id, mode, file }: Input) {
  if (id === 'file-recover') {
    const source = text
      .trim()
      .replace(/^data:[^,]*;base64,/i, '')
      .replace(/\s+/g, '')
    try {
      check(source, 'Paste Base64.')
      return 'data:application/octet-stream;base64,' + btoa(atob(source))
    } catch {
      throw new Invalid('Paste valid Base64 or a Base64 data URL.')
    }
  }
  check(!file || file.size <= 8000000, 'Choose a file up to 8 MB.')
  const a = file ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(text)
  const mime = file?.type || (file ? 'application/octet-stream' : 'text/plain')
  switch (id) {
    case 'file-inspect': {
      const first = Array.from(a.slice(0, 16), (v) => hex(v)).join('')
      return [
        'Name  ' + (file?.name ?? 'Text input'),
        'Bytes  ' + a.length,
        'Type  ' + mime,
        'Signature  ' + signature(first),
        'First bytes  ' + first
      ].join('\n')
    }
    case 'file-hash':
      return Array.from(new Uint8Array(await crypto.subtle.digest(mode, a)), (v) => hex(v)).join('')
    case 'file-base64':
    case 'file-data-url':
      check(a.length <= 740000, 'Use up to 740 kB for Base64 output.')
      return (id === 'file-base64' ? '' : 'data:' + mime + ';base64,') + b64(a)
    case 'file-dump': {
      check(a.length <= 160000, 'Use up to 160 kB for a hex dump.')
      const out = []
      for (let i = 0; i < a.length; i += 16) {
        const line = Array.from(a.subarray(i, i + 16))
        out.push(
          hex(i, 8) +
            '  ' +
            line
              .map((v) => hex(v))
              .join(' ')
              .padEnd(47) +
            '   ' +
            line.map((v) => (v >= 32 && v < 127 ? String.fromCharCode(v) : '.')).join('')
        )
      }
      return out.join('\n')
    }
    case 'file-lines': {
      let r = 0,
        l = 0,
        both = 0
      for (let i = 0; i < a.length; i++) {
        if (a[i] === 13) {
          if (a[i + 1] === 10) {
            both++
            i++
          } else r++
        } else if (a[i] === 10) l++
      }
      return 'LF    ' + l + '\nCRLF  ' + both + '\nCR    ' + r
    }
    case 'file-strings': {
      const n = Number(other)
      check(Number.isInteger(n) && n > 0, 'Use a positive integer.')
      let start = 0,
        size = 0
      const out = []
      for (let i = 0; i <= a.length; i++)
        if (i === a.length || a[i] < 32 || a[i] > 126) {
          if (i - start >= n) {
            size += i - start + 1
            check(size <= 900000, 'Too many matches. Increase minimum length.')
            out.push(new TextDecoder().decode(a.subarray(start, i)))
          }
          start = i + 1
        }
      return out.join('\n')
    }
    case 'file-histogram': {
      const hist = new Uint32Array(256)
      for (const b of a) hist[b]++
      return Array.from(hist, (v, i) => hex(i) + '  ' + v).join('\n')
    }
    case 'file-utf8': {
      try {
        const value = new TextDecoder('utf-8', { fatal: true }).decode(a)
        return (
          'Valid UTF-8\nBOM  ' +
          (a[0] === 239 && a[1] === 187 && a[2] === 191 ? 'yes' : 'no') +
          '\nUTF-16 units excluding BOM  ' +
          value.length
        )
      } catch {
        return 'Invalid UTF-8'
      }
    }
    case 'file-adler': {
      let x = 1,
        y = 0
      for (const b of a) {
        x = (x + b) % 65521
        y = (y + x) % 65521
      }
      return hex(y * 65536 + x, 8)
    }
    case 'file-crc': {
      let x = -1
      for (const b of a) {
        x ^= b
        for (let i = 0; i < 8; i++) x = (x >>> 1) ^ (x & 1 ? 0xedb88320 : 0)
      }
      return hex(~x >>> 0, 8)
    }
    case 'file-compress': {
      const stream = new Blob([a]).stream().pipeThrough(new CompressionStream('gzip'))
      return (
        'data:application/gzip;base64,' +
        b64(new Uint8Array(await new Response(stream).arrayBuffer()))
      )
    }
    default:
      throw Error()
  }
}
