import { dispatch, requireInput as check, Invalid, type Input } from './operation'
import { run as b64, decode } from './base64'
import { decodeHTML, escapeText } from 'entities'
function bytes(s: string) {
  return new TextEncoder().encode(s)
}
function utf8(data: number[]) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(data))
  } catch {
    throw new Invalid('These bytes are not valid UTF-8.')
  }
}
function hex(n: number, width = 2) {
  return n.toString(16).padStart(width, '0')
}
function codec(base: number, width: number) {
  return ({ text, mode }: Input) => {
    if (mode === 'Encode')
      return Array.from(bytes(text), (v) => v.toString(base).padStart(width, '0')).join(' ')
    const raw = text.replace(/\s/g, '')
    check(base === 10 || raw.length % width === 0, 'Enter complete byte groups.')
    const parts =
      base === 10
        ? text.trim().split(/[\s,]+/)
        : (raw.match(new RegExp('.{' + width + '}', 'g')) ?? [])
    return utf8(
      parts.map((v) => {
        check(
          (base === 2 ? /^[01]+$/ : base === 16 ? /^[\da-f]+$/i : /^\d{1,3}$/).test(v) &&
            parseInt(v, base) <= 255,
          'Check byte values and separators.'
        )
        return parseInt(v, base)
      })
    )
  }
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function encode32(data: Uint8Array) {
  let n = 0,
    bits = 0,
    s = ''
  for (const value of data) {
    n = (n << 8) | value
    bits += 8
    while (bits >= 5) {
      bits -= 5
      s += alphabet[(n >>> bits) & 31]
    }
  }
  if (bits) s += alphabet[(n << (5 - bits)) & 31]
  return s.padEnd(Math.ceil(s.length / 8) * 8, '=')
}
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '
const codes =
  '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----. /'.split(
    ' '
  )
const phonetic =
  'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(
    ' '
  )
export const run = dispatch({
  hex: codec(16, 2),
  binary: codec(2, 8),
  decimal: codec(10, 1),
  unicode: ({ text, mode }) => {
    if (mode === 'Encode')
      return Array.from(text, (s) => 'U+' + hex(s.codePointAt(0)!, 4).toUpperCase()).join(' ')
    return text
      .trim()
      .split(/\s+/)
      .map((v) => {
        const n = parseInt(v.slice(2), 16)
        check(
          /^U\+[\da-f]{1,6}$/i.test(v) && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff),
          'Enter Unicode scalar values such as U+0041.'
        )
        return String.fromCodePoint(n)
      })
      .join('')
  },
  'unicode-escape': ({ text, mode }) =>
    mode === 'Encode'
      ? text
          .split('')
          .map((s) => '\\u' + hex(s.charCodeAt(0), 4))
          .join('')
      : text.replace(/\\u([\da-f]{4})/gi, (_, s) => String.fromCharCode(parseInt(s, 16))),
  base64url: (input) => {
    if (input.mode !== 'Decode')
      return b64(input).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
    check(/^[\w-]*={0,2}$/.test(input.text), 'Use URL-safe Base64 characters.')
    return decode(input.text.replaceAll('-', '+').replaceAll('_', '/'))
  },
  base32: ({ text, mode }) => {
    if (mode === 'Encode') return encode32(bytes(text))
    const source = text.trim().toUpperCase()
    let n = 0,
      bits = 0
    const out: number[] = []
    for (const c of source.replace(/=+$/, '')) {
      const code = alphabet.indexOf(c)
      check(code >= 0, 'Use the Base32 alphabet.')
      n = (n << 5) | code
      bits += 5
      if (bits >= 8) {
        bits -= 8
        out.push((n >>> bits) & 255)
      }
    }
    const canonical = encode32(Uint8Array.from(out))
    check(
      canonical === source || canonical.replace(/=+$/, '') === source,
      'Invalid Base32 length or padding.'
    )
    return utf8(out)
  },
  entities: ({ text, mode }) =>
    mode === 'Escape'
      ? escapeText(text).replaceAll('"', '&quot;').replaceAll("'", '&#39;')
      : decodeHTML(text),
  morse: ({ text, mode }) => {
    const encode = mode === 'Encode'
    return (encode ? [...text.toUpperCase()] : text.trim().split(/\s+/))
      .map((s) => {
        const v = encode ? codes[letters.indexOf(s)] : letters[codes.indexOf(s)]
        check(v, 'Use A–Z, digits and spaces. Separate Morse letters with spaces and words with /.')
        return v
      })
      .join(encode ? ' ' : '')
  },
  phonetic: ({ text }) =>
    Array.from(text.toUpperCase(), (s) => phonetic[letters.indexOf(s)] ?? s).join(' '),
  'data-uri': (input) => {
    if (input.mode === 'Encode') return 'data:text/plain;charset=utf-8;base64,' + b64(input)
    check(/^data:[^,]*;base64,/i.test(input.text), 'Use a Base64 data URL containing UTF-8 text.')
    return decode(input.text.slice(input.text.indexOf(',') + 1))
  },
  digest: async ({ text, mode }) =>
    Array.from(new Uint8Array(await crypto.subtle.digest(mode, bytes(text))), (v) => hex(v)).join(
      ''
    )
})
