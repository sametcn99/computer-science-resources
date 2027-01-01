import { requireInput as check, type Input } from './operation'
const bytes = (s: string) => new TextEncoder().encode(s)
const utf8 = (a: Uint8Array) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(a)
const hex = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0')
function parts(s: string, pattern: RegExp, size: number) {
  const raw = s.replace(/\s+/g, '')
  check(pattern.test(raw) && raw.length % size === 0, 'Check the digits and group length.')
  return raw.match(new RegExp('.{' + size + '}', 'g')) ?? []
}
function percent(s: string) {
  check(/^(%[\da-fA-F]{2})+$/.test(s), 'Use % followed by two hex digits per byte.')
  return s.toUpperCase().split('%').slice(1)
}
async function gzip(s: string, decode: boolean) {
  if (!decode) {
    const data = await new Response(
      new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))
    ).arrayBuffer()
    let out = ''
    for (let i = 0; i < data.byteLength; i += 8192)
      out += String.fromCharCode(...new Uint8Array(data.slice(i, i + 8192)))
    return btoa(out)
  }
  const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  const stream = new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const buf = new Uint8Array(1000000)
  let i = 0
  try {
    while (true) {
      const { value, done } = await stream.read()
      if (done) break
      check(value.length + i <= buf.length, 'Too much expanded data.')
      buf.set(value, i)
      i += value.length
    }
  } finally {
    await stream.cancel()
  }
  return utf8(buf.subarray(0, i))
}
export async function run({ text, id, mode, other }: Input) {
  const decode = mode === 'Decode'
  switch (id) {
    case 'octal':
      return decode
        ? utf8(Uint8Array.from(parts(text, /^([0-3][0-7]{2})+$/, 3), (x) => parseInt(x, 8)))
        : Array.from(bytes(text), (n) => n.toString(8).padStart(3, '0')).join(' ')
    case 'utf16':
      return decode
        ? parts(text, /^[\da-f]+$/i, 4)
            .map((x) => String.fromCharCode(parseInt(x, 16)))
            .join('')
        : text
            .split('')
            .map((c) => hex(c.charCodeAt(0), 4))
            .join(' ')
    case 'ascii-table': {
      const nums = text.trim().split(/\s+/).map(Number),
        [lo, hi] = nums
      check(
        nums.length === 2 &&
          nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 127) &&
          lo <= hi,
        'Enter a range such as 32 126.'
      )
      const labels =
        'NUL SOH STX ETX EOT ENQ ACK BEL BS HT LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US SPACE'.split(
          ' '
        )
      return (
        'DEC  HEX  OCT  BINARY   SYMBOL\n' +
        Array.from({ length: hi - lo + 1 }, (_, i) => {
          const n = i + lo
          return [
            String(n).padStart(3),
            hex(n) + ' ',
            n.toString(8).padStart(3, '0'),
            n.toString(2).padStart(7, '0'),
            labels[n] ?? (n === 127 ? 'DEL' : String.fromCharCode(n))
          ].join('  ')
        }).join('\n')
      )
    }
    case 'byte-swap': {
      const a = parts(text, /^[\da-f]+$/i, 2),
        k = Number(other)
      check(
        Number.isInteger(k) && k > 0 && a.length % k === 0,
        'Group size must divide the byte count.'
      )
      return a.map((_, i) => a[i + k - 1 - 2 * (i % k)]).join(' ')
    }
    case 'uri':
      return decode ? decodeURI(text) : encodeURI(text)
    case 'quoted-printable': {
      if (decode) {
        const raw = text.replace(/[ \t]+(?=\r?\n|$)/g, '').replace(/=\r?\n/g, '')
        check(!/=(?![\da-f]{2})|[^\t\n\r\x20-\x7E]/i.test(raw), 'Check the quoted-printable input.')
        return utf8(
          Uint8Array.from(
            raw.replace(/=([\da-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))),
            (c) => c.charCodeAt(0)
          )
        )
      }
      let out = '',
        column = 0
      for (const n of bytes(text)) {
        const v = n >= 33 && n <= 126 && n !== 61 ? String.fromCharCode(n) : '=' + hex(n)
        if (column + v.length > 75) {
          out += '=\r\n'
          column = 0
        }
        out += v
        column += v.length
      }
      return out
    }
    case 'gzip-text':
      return gzip(text, mode === 'Decompress')
    case 'utf8-info':
      check(text.length <= 30000, 'Use a shorter text.')
      return Array.from(
        text,
        (c) =>
          JSON.stringify(c) +
          '  U+' +
          hex(c.codePointAt(0) ?? 0, 4) +
          '  ' +
          Array.from(bytes(c), (v) => hex(v)).join(' ')
      ).join('\n')
    case 'percent-bytes':
      return decode
        ? percent(text.trim()).join(' ')
        : parts(text, /^[\da-f]+$/i, 2)
            .map((x) => '%' + x.toUpperCase())
            .join('')
    case 'data-uri-info': {
      const i = text.indexOf(',')
      check(/^data:/i.test(text) && i >= 5, 'Paste a data URL.')
      const meta = text.slice(5, i),
        b64 = /;base64$/i.test(meta),
        v = text.slice(i + 1)
      const size = b64
        ? atob(decodeURIComponent(v)).length
        : bytes(v.replace(/%[\da-f]{2}/gi, 'x')).length
      return (
        (meta.split(';')[0] || 'text/plain') +
        '\nEncoding  ' +
        (b64 ? 'Base64' : 'URL') +
        '\nBytes  ' +
        size
      )
    }
    case 'base64-clean': {
      const k = Number(other)
      check(
        Number.isInteger(k) && k >= 4 && k <= 1024 && k % 4 === 0,
        'Use a multiple of four between 4 and 1024.'
      )
      return (
        btoa(atob(text))
          .match(new RegExp('.{1,' + k + '}', 'g'))
          ?.join('\r\n') ?? ''
      )
    }
    case 'decimal-entities':
      return Array.from(
        text,
        (c) =>
          '&#' +
          (mode === 'Decimal' ? String(c.codePointAt(0)) : 'x' + hex(c.codePointAt(0) ?? 0)) +
          ';'
      ).join('')
    default:
      throw Error()
  }
}
