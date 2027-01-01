import { base32, base32crockford, base32hex, base36, base58, base64, hex } from '@scure/base'
import { type Operation, requireInput as check } from './operation'
const alpha45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
const zero = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#'
const adobe = Array.from({ length: 85 }, (_, i) => String.fromCharCode(33 + i)).join('')
const bytes = (s: string) => new TextEncoder().encode(s)
const utf = (data: Uint8Array) =>
  new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
const unhex = (s: string) => hex.decode(s.replace(/\s+/g, ''))
function encode85(data: Uint8Array, z: boolean) {
  const alphabet = z ? zero : adobe
  check(!z || data.length % 4 === 0, 'Z85 requires a multiple of four input bytes.')
  let result = ''
  for (let i = 0; i < data.length; i += 4) {
    let n = 0,
      block = ''
    for (let j = 0; j < 4; j++) n = n * 256 + (data[i + j] ?? 0)
    for (let j = 0; j < 5; j++) {
      block = alphabet[n % 85] + block
      n = Math.floor(n / 85)
    }
    result += block.slice(0, Math.min(5, data.length - i + 1))
  }
  return result
}
function decode85(s: string, z: boolean) {
  const alphabet = z ? zero : adobe
  if (!z) s = s.replace(/\s/g, '').replace(/^<~(.*)~>$/, '$1')
  const output: number[] = []
  let digits = ''
  for (const [i, c] of Array.from(s).entries()) {
    if (!z && c === 'z' && !digits) {
      output.push(0, 0, 0, 0)
      continue
    }
    check(alphabet.includes(c), 'Unknown Base85 character.')
    digits += c
    if (digits.length === 5 || i === s.length - 1) {
      const length = digits.length
      check(length >= 2 && (!z || length === 5), 'Incomplete Base85 group.')
      let n = 0
      for (const ch of digits.padEnd(5, alphabet[84])) n = n * 85 + alphabet.indexOf(ch)
      check(n <= 0xffffffff, 'Group exceeds 32 bits.')
      for (let j = 0; j < length - 1; j++) output.push((n >>> (24 - j * 8)) & 255)
      digits = ''
    }
  }
  return utf(Uint8Array.from(output))
}
function point(n: number) {
  check(
    Number.isInteger(n) && n >= 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff),
    'Enter valid Unicode scalar values.'
  )
  return String.fromCodePoint(n)
}
export const run: Operation = ({ id, mode, text }) => {
  const encode = mode === 'Encode',
    data = bytes(text)
  const coders = { base32hex, base36, base58, crockford: base32crockford }
  if (id && Object.hasOwn(coders, id)) {
    const codec = coders[id as keyof typeof coders]
    if (id === 'base36' || id === 'base58')
      check(data.length <= 4096, 'Use up to 4,096 input bytes.')
    return encode ? codec.encode(data) : utf(codec.decode(text.trim()))
  }
  switch (id) {
    case 'base64-hex':
      return mode.startsWith('Base64')
        ? hex.encode(base64.decode(text.trim()))
        : base64.encode(unhex(text))
    case 'base32-64':
      return mode.startsWith('Base32')
        ? base64.encode(base32.decode(text.trim()))
        : base32.encode(base64.decode(text.trim()))
    case 'ascii85':
    case 'z85':
      return encode ? encode85(data, id === 'z85') : decode85(text, id === 'z85')
    case 'base45': {
      if (encode) {
        let result = ''
        for (let i = 0; i < data.length; i += 2) {
          const pair = i + 1 < data.length,
            n = pair ? data[i] * 256 + data[i + 1] : data[i]
          result +=
            alpha45[n % 45] +
            alpha45[Math.floor(n / 45) % 45] +
            (pair ? alpha45[Math.floor(n / 2025)] : '')
        }
        return result
      }
      const raw = []
      for (let i = 0; i < text.length; i += 3) {
        const a = Array.from(text.slice(i, i + 3), (c) => alpha45.indexOf(c))
        const n = a[0] + 45 * a[1] + 2025 * (a[2] ?? 0)
        check(
          a.length >= 2 && !a.includes(-1) && n < (a.length === 2 ? 256 : 65536),
          'Check Base45 groups and spaces.'
        )
        if (a.length === 3) raw.push(n >> 8)
        raw.push(n & 255)
      }
      return utf(Uint8Array.from(raw))
    }
    case 'utf32': {
      if (encode)
        return Array.from(text, (c) => c.codePointAt(0)!.toString(16).padStart(8, '0')).join(' ')
      const s = text.replace(/\s/g, '')
      check(/^(?:[a-f\d]{8})+$/i.test(s), 'Use eight hexadecimal digits per code point.')
      return s
        .match(/.{8}/g)!
        .map((v) => point(parseInt(v, 16)))
        .join('')
    }
    case 'unicode-points': {
      if (encode) return Array.from(text, (c) => c.codePointAt(0)).join(' ')
      check(/^\s*\d+(?:[\s,]+\d+)*\s*$/.test(text), 'Use decimal Unicode values.')
      return text
        .trim()
        .split(/[\s,]+/)
        .map((n) => point(Number(n)))
        .join('')
    }
    case 'varint':
    case 'zigzag': {
      const s = text.trim()
      if (!encode && id === 'varint') {
        const a = unhex(s)
        check(
          a.length > 0 &&
            a.length <= 10 &&
            a.every((v, i) => v < 128 === (i === a.length - 1)) &&
            (a.length < 10 || a[9] <= 1),
          'Use a single unsigned 64-bit varint.'
        )
        return String(a.reduceRight((n, x) => n * 128n + BigInt(x & 127), 0n))
      }
      check(/^-?\d{1,20}$/.test(s), 'Enter a 64-bit integer.')
      let n = BigInt(s)
      if (id === 'zigzag' && encode) {
        check(BigInt.asIntN(64, n) === n, 'Use a signed 64-bit number.')
        return String(n < 0 ? -2n * n - 1n : 2n * n)
      }
      check(BigInt.asUintN(64, n) === n, 'Use an unsigned 64-bit number.')
      if (id === 'zigzag') return String((n >> 1n) ^ -(n & 1n))
      const result = []
      do {
        result.push(Number(n & 127n) + (n > 127 ? 128 : 0))
        n >>= 7n
      } while (n)
      return hex.encode(Uint8Array.from(result))
    }
    case 'json-pointer-token':
      if (encode) return text.replaceAll('~', '~0').replaceAll('/', '~1')
      check(!/\/|~(?![01])/.test(text), 'Use ~0 and ~1 escapes.')
      return text.replaceAll('~1', '/').replaceAll('~0', '~')
    case 'mime-word': {
      if (encode) {
        check(data.length <= 45, 'Use a subject up to 45 UTF-8 bytes.')
        return '=?UTF-8?B?' + base64.encode(data) + '?='
      }
      const m = /^=\?UTF-8\?B\?([^?]+)\?=$/i.exec(text.trim())
      check(m, 'Enter a single Base64 encoded UTF-8 word.')
      return utf(base64.decode(m[1]))
    }
    case 'netstring': {
      if (encode) return data.length + ':' + text + ','
      const m = /^(0|[1-9]\d*):([\s\S]*),$/.exec(text)
      check(m && bytes(m[2]).length === Number(m[1]), 'Check the byte count and trailing comma.')
      return m[2]
    }
    case 'sql-quote':
    case 'shell-quote':
      check(!text.includes('\0'), 'NUL cannot be represented here.')
      return "'" + text.replaceAll("'", id === 'sql-quote' ? "''" : "'\\''") + "'"
    case 'csv-escape':
      return '"' + text.replaceAll('"', '""') + '"'
    case 'css-escape':
      return Array.from(text, (c, i) => {
        const n = c.codePointAt(0)!
        if (!n) return '\ufffd'
        if (n < 32 || n === 127 || (/\d/.test(c) && (!i || (i === 1 && text[0] === '-'))))
          return '\\' + n.toString(16) + ' '
        if (c === '-' && text.length === 1) return '\\-'
        return n >= 128 || /[\w-]/.test(c) ? c : '\\' + c
      }).join('')
    default:
      return JSON.stringify(
        {
          utf8: data.length,
          utf16: text.length * 2,
          base64: Math.ceil(data.length / 3) * 4,
          hex: data.length * 2,
          percent: encodeURIComponent(text).length
        },
        null,
        2
      )
  }
}
