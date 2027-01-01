import { base64, hex } from '@scure/base'
import { type Input, requireInput as check } from './operation'
import { instant } from './clockwork'
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const random = (n: number) => hex.encode(bytes(n))
function integer(s: string, min = 1, max = 100) {
  const n = Number(s)
  check(
    s?.trim() && Number.isInteger(n) && n >= min && n <= max,
    'Use a whole number from ' + min + ' to ' + max + '.'
  )
  return n
}
function choose(n: number, alphabet: string) {
  const chars = [...alphabet]
  check(
    chars.length >= 2 && chars.length <= 256 && new Set(chars).size === chars.length,
    'Use 2–256 distinct characters.'
  )
  const limit = 256 - (256 % chars.length)
  let out = ''
  while (n > 0) {
    for (const b of bytes(n))
      if (b < limit) {
        out += chars[b % chars.length]
        n--
      }
  }
  return out
}
function when(ms: number) {
  return new Date(ms).toISOString()
}
const utf = (s: string) => new TextEncoder().encode(s)
export async function run({ id, text, other, mode }: Input) {
  const s = text.trim()
  switch (id) {
    case 'password': {
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
      return choose(
        integer(s, 12, 256),
        mode === 'Avoid lookalikes'
          ? chars.replace(/[l1OIi0o]/g, '')
          : chars + (mode === 'Letters and digits' ? '' : '!@#$%&*+-=?_.,')
      )
    }
    case 'custom-id':
      return choose(integer(s, 1, 128), other)
    case 'random-bytes': {
      const a = bytes(integer(s, 1, 4096))
      return mode === 'Hex'
        ? hex.encode(a)
        : mode === 'Base64'
          ? base64.encode(a)
          : Array.from(a, (n) => n.toString(2).padStart(8, '0')).join(' ')
    }
    case 'hmac': {
      check(other, 'Supply a sample key.')
      const key = await crypto.subtle.importKey(
        'raw',
        utf(other),
        { name: 'HMAC', hash: mode },
        false,
        ['sign']
      )
      return hex.encode(new Uint8Array(await crypto.subtle.sign('HMAC', key, utf(text))))
    }
    case 'uuid5': {
      const suffix = ({ DNS: '10', URL: '11', OID: '12', 'X.500': '14' } as Record<string, string>)[
        mode
      ]
      const namespace = hex.decode('6ba7b8' + suffix + '9dad11d180b400c04fd430c8')
      const names = text.split(/\r?\n/)
      check(names.length <= 100, 'Use up to 100 names.')
      const results = []
      for (const name of names) {
        const raw = await new Blob([namespace, utf(name)]).arrayBuffer()
        const value = new Uint8Array(await crypto.subtle.digest('SHA-1', raw)).slice(0, 16)
        value[6] = (value[6] & 15) | 80
        value[8] = (value[8] & 63) | 128
        const h = hex.encode(value)
        results.push(
          [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-')
        )
      }
      return results.join('\n')
    }
    case 'uuid-time': {
      check(
        /^[a-f\d]{8}-[a-f\d]{4}-[167][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(s),
        'Use a version 1, 6 or 7 UUID.'
      )
      const [a, b, c] = s.split('-')
      if (c[0] === '7') return when(parseInt(a + b, 16))
      const ticks = BigInt('0x' + (c[0] === '1' ? c.slice(1) + b + a : a + b + c.slice(1)))
      return when(Number(ticks / 10000n) - 12219292800000)
    }
    case 'ulid-time': {
      check(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(s), 'Enter a 26-character ULID.')
      const t = Array.from(s.slice(0, 10).toUpperCase()).reduce(
        (n, c) => 32 * n + '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.indexOf(c),
        0
      )
      return when(t) + '\nRandom  ' + s.slice(10)
    }
    case 'objectid-date': {
      check(/^[\da-f]{24}$/i.test(s), 'Enter a 24-digit hexadecimal ObjectId.')
      return (
        when(parseInt(s.slice(0, 8), 16) * 1000) +
        '\nProcess  ' +
        s.slice(8, 18) +
        '\nCounter  ' +
        parseInt(s.slice(18), 16)
      )
    }
    case 'vcard': {
      const clean = (s: string) => s.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n')
      const [email, phone] = other.split(/\r?\n/)
      check(
        s && email && phone && !/\r(?!\n)/.test(text + other),
        'Include the name, email and phone.'
      )
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:' + clean(s),
        'N:' + clean(s) + ';;;;',
        'EMAIL:' + clean(email),
        'TEL:' + clean(phone),
        'END:VCARD',
        ''
      ].join('\r\n')
    }
    case 'email-plus': {
      const tags = other.trim().split(/\r?\n/)
      check(
        /^[\w.-]+@[\w.-]+\.\w+$/.test(s) &&
          s.length <= 254 &&
          tags.length <= 500 &&
          tags.every((t) => /^[\w.-]+$/.test(t)),
        'Use a plain email and up to 500 alphanumeric tags.'
      )
      return tags.map((t) => s.replace('@', '+' + t + '@')).join('\n')
    }
    case 'luhn':
    case 'gtin': {
      const verify = mode === 'Verify'
      check(
        /^\d{1,100}$/.test(s) &&
          (!verify || s.length > 1) &&
          (id !== 'gtin' || [7, 11, 12, 13].includes(s.length)),
        'Use a valid number of digits.'
      )
      const digits = verify ? s.slice(0, -1) : s
      const sum = [...digits]
        .reverse()
        .reduce(
          (n, c, i) => n + (i % 2 ? +c : id === 'gtin' ? 3 * +c : +c > 4 ? 2 * +c - 9 : 2 * +c),
          0
        )
      const value = digits + (10 - (sum % 10))
      return verify ? (value === s ? 'Valid' : 'Invalid') : value
    }
    case 'sample-matrix': {
      const [h, w] = s.split(/\s+/).map((k) => integer(k))
      check(h && w, 'Use a row count and column count.')
      const rows = Array.from({ length: h }, () => Array.from(bytes(w)))
      return mode === 'JSON'
        ? JSON.stringify(rows)
        : rows.map((r) => r.join(mode === 'CSV' ? ',' : '\t')).join('\n')
    }
  }
  const n = integer(s),
    now = Date.now()
  if (id === 'sample-events') {
    const t = instant(other.trim())
    return JSON.stringify(
      Array.from({ length: n }, (_, i) => ({
        id: i + 1,
        start: when(t + i * 3600000),
        end: when(t + i * 3600000 + 1800000)
      })),
      null,
      2
    )
  }
  if (id === 'sample-sql') check(/^[a-zA-Z_]\w{0,60}$/.test(other), 'Use a simple table name.')
  const prefix =
      Math.floor(now / 1000)
        .toString(16)
        .padStart(8, '0') + random(5),
    counter = parseInt(random(3), 16)
  return Array.from({ length: n }, (_, i) => {
    switch (id) {
      case 'objectid':
        return prefix + ((counter + i) % 16777216).toString(16).padStart(6, '0')
      case 'traceparent':
        return '00-' + random(16) + '-' + random(8) + (mode === 'Sampled' ? '-01' : '-00')
      case 'sample-urls':
        return 'https://example.org/posts/' + (i + 1) + '?tag=' + ['dev', 'web', 'data'][i % 3]
      case 'sample-coordinates':
        return (Math.random() * 180 - 90).toFixed(6) + ',' + (Math.random() * 360 - 180).toFixed(6)
      case 'sample-sql':
        return (
          'INSERT INTO ' +
          other +
          ' (id, email) VALUES (' +
          (i + 1) +
          ", 'user" +
          (i + 1) +
          "@example.org');"
        )
      default: {
        const time = when(now - (n - i) * 1000),
          level = i % 4 === 0 ? 'WARN' : 'INFO',
          message = 'Task ' + (i + 1) + ' finished'
        return mode === 'Plain'
          ? [time, level, message].join(' ')
          : JSON.stringify({ time, level, message })
      }
    }
  }).join('\n')
}
