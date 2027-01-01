import { dispatch, requireInput as check, Invalid } from './operation'
function web(s: string, base?: string) {
  const url = new URL(s, base)
  check(['https:', 'http:'].includes(url.protocol), 'Enter an absolute HTTP or HTTPS URL.')
  return url
}
function pretty(v: unknown) {
  return JSON.stringify(v, null, 2)
}
function group(items: Iterable<[string, string]>) {
  const values = new Map<string, string[]>()
  for (const [k, v] of items) {
    const a = values.get(k) ?? []
    a.push(v)
    values.set(k, a)
  }
  return Object.fromEntries([...values].map(([k, a]) => [k, a.length === 1 ? a[0] : a]))
}
function pair(s: string, delimiter: string): [string, string] {
  const i = s.indexOf(delimiter)
  check(i > 0, 'Each entry needs a name followed by ' + delimiter)
  return [s.slice(0, i).trim(), s.slice(i + 1).trim()]
}
function ip(s: string) {
  const a = s.split('.')
  check(
    a.length === 4 && a.every((n) => /^(0|[1-9]\d{0,2})$/.test(n) && +n <= 255),
    'Use a dotted IPv4 address.'
  )
  return a.reduce((x, n) => 256 * x + Number(n), 0)
}
function dotted(n: number) {
  return [24, 16, 8, 0].map((i) => (n >>> i) & 255).join('.')
}
function size(s: string) {
  check(s.trim() && Number.isFinite(+s) && +s > 0, 'Enter a positive size.')
  return +s
}
export const run = dispatch({
  'url-parts': ({ text }) => {
    const { protocol, hostname, port, pathname, origin, searchParams, hash } = web(text)
    return pretty({ origin, protocol, hostname, port, pathname, query: group(searchParams), hash })
  },
  'url-clean': ({ text }) => {
    const url = web(text)
    for (const k of new Set(url.searchParams.keys()))
      if (/^(utm_.+|gclid|dclid|fbclid|msclkid|mc_cid|mc_eid|igshid|yclid|twclid)$/i.test(k))
        url.searchParams.delete(k)
    return url.href
  },
  params: ({ text }) => pretty(group(new URLSearchParams(text.trim()))),
  'url-resolve': ({ text, other }) => web(text, web(other).href).href,
  headers: ({ text }) =>
    pretty(
      group(
        text
          .trim()
          .split(/\r?\n/)
          .map((s) => {
            const [key, v] = pair(s, ':')
            check(/^[^\s:]+$/.test(key), 'Check the header name.')
            return [key.toLowerCase(), v]
          })
      )
    ),
  cookies: ({ text, mode }) =>
    pretty(
      group(
        text
          .trim()
          .replace(/^cookie:\s*/i, '')
          .split(';')
          .filter((s) => s.trim())
          .map((s) => {
            const [key, v] = pair(s, '=')
            return [key, mode === 'Raw' ? v : decodeURIComponent(v)]
          })
      )
    ),
  punycode: ({ text }) => {
    check(!/[\s/:@#?\\]/.test(text.trim()), 'Enter just a hostname.')
    return web('https://' + text.trim()).hostname
  },
  ipv4: ({ text }) => {
    const s = text.trim(),
      n = /^\d+$/.test(s) ? +s : ip(s)
    check(n <= 4294967295, 'Enter an unsigned 32-bit value.')
    return [
      'Address  ' + dotted(n),
      'Decimal  ' + n,
      'Hex      0x' + n.toString(16).padStart(8, '0'),
      'Binary   ' + n.toString(2).padStart(32, '0')
    ].join('\n')
  },
  cidr: ({ text }) => {
    const parts = text.trim().split('/')
    check(
      parts.length === 2 && /^\d{1,2}$/.test(parts[1]) && +parts[1] <= 32,
      'Use address/prefix with a prefix from 0 to 32.'
    )
    const n = ip(parts[0]),
      count = 2 ** (32 - Number(parts[1])),
      first = Math.floor(n / count) * count
    return [
      'Network    ' + dotted(first) + '/' + parts[1],
      'Mask       ' + dotted(2 ** 32 - count),
      'Last       ' + dotted(first + count - 1),
      'Addresses  ' + count
    ].join('\n')
  },
  path: ({ text }) => {
    const slash = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\')),
      file = text.slice(slash + 1),
      dot = file.lastIndexOf('.')
    return pretty({
      directory: text.slice(0, slash + 1),
      file,
      stem: dot > 0 ? file.slice(0, dot) : file,
      extension: dot > 0 ? file.slice(dot) : ''
    })
  },
  mailto: ({ text, other }) => {
    check(/^[\w.+-]+@[\w.-]+$/.test(text), 'Use one email address.')
    const [subject, ...body] = other.split('\n')
    return (
      'mailto:' +
      text +
      '?subject=' +
      encodeURIComponent(subject) +
      '&body=' +
      encodeURIComponent(body.join('\r\n'))
    )
  },
  'regex-escape': ({ text }) => text.replace(/[.*+?^$()|[\]{}\\/]/g, '\\$&'),
  env: ({ text }) =>
    pretty(
      Object.fromEntries(
        text
          .split(/\r?\n/)
          .filter((s) => s.trim() && !s.trimStart().startsWith('#'))
          .map((s) => {
            const [k, v] = pair(s, '=')
            check(/^[A-Za-z_]\w*$/.test(k), 'Enter a valid variable name.')
            return [k, v.replace(/^(["'])(.*)\1$/, '$2')]
          })
      )
    ),
  chmod: ({ text }) => {
    const s = text.trim(),
      bits = 'rwxrwxrwx'
    if (/^[0-7]{3}$/.test(s))
      return [...parseInt(s, 8).toString(2).padStart(9, '0')]
        .map((b, i) => (b === '1' ? bits[i] : '-'))
        .join('')
    if (/^([r-][w-][x-]){3}$/.test(s))
      return parseInt(s.replace(/-/g, '0').replace(/[rwx]/g, '1'), 2).toString(8).padStart(3, '0')
    throw new Invalid('Use three octal digits or nine permission characters.')
  },
  semver: ({ text }) => {
    const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+([\w.-]+))?$/.exec(
      text.trim()
    )
    check(
      m &&
        [m[4], m[5]].every(
          (p, i) =>
            !p || p.split('.').every((t) => /^[a-z\d-]+$/i.test(t) && (i || !/^0\d+$/.test(t)))
        ),
      'Use major.minor.patch with optional -prerelease and +build.'
    )
    return pretty({
      major: m[1],
      minor: m[2],
      patch: m[3],
      prerelease: m[4] ?? null,
      build: m[5] ?? null
    })
  },
  'css-units': ({ text, other, mode }) => {
    check(text.trim() && Number.isFinite(+text), 'Enter a numeric CSS size.')
    const root = size(other)
    return mode === 'PX to REM' ? +text / root + 'rem' : +text * root + 'px'
  },
  aspect: ({ text, other, mode }) => {
    const m = /^(\d{1,8})\s*[x×:]\s*(\d{1,8})$/i.exec(text.trim())
    check(m, 'Use width × height.')
    const w = size(m[1]),
      h = size(m[2]),
      n = size(other)
    let a = w,
      b = h
    while (b) [a, b] = [b, a % b]
    return (
      'Ratio  ' +
      w / a +
      ':' +
      h / a +
      '\nSize   ' +
      (mode === 'Target width'
        ? n + ' × ' + Math.round((n * h) / w)
        : Math.round((n * w) / h) + ' × ' + n)
    )
  }
})
