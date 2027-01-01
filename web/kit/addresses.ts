import ip from 'ipaddr.js'
import { type Operation, requireInput as check } from './operation'
function parse(s: string) {
  check(
    ip.IPv4.isValidFourPartDecimal(s) || ip.IPv6.isValid(s),
    'Enter a dotted IPv4 or IPv6 address.'
  )
  const addr = ip.parse(s),
    bytes = addr.toByteArray()
  const n = bytes.reduce((x, b) => (x << 8n) + BigInt(b), 0n)
  return { addr, bytes, n, bits: bytes.length * 8 }
}
function format(n: bigint, bits: number) {
  const values = Array.from({ length: bits / 8 }, (_, i) =>
    Number((n >> BigInt(bits - 8 - i * 8)) & 255n)
  )
  return ip.fromByteArray(values).toString()
}
function block(s: string) {
  const [address, length, ...rest] = s.split('/')
  const { bits, n } = parse(address),
    prefix = Number(length)
  check(!rest.length && /^\d{1,3}$/.test(length) && prefix <= bits, 'Use a valid CIDR prefix.')
  const size = 1n << BigInt(bits - prefix),
    start = (n / size) * size
  return { bits, prefix, start, end: start + size - 1n, size }
}
const hex = (n: number) => n.toString(16).padStart(2, '0')
export const run: Operation = ({ text, id = '', mode, other }) => {
  const s = text.trim(),
    t = other.trim()
  if (id.startsWith('mac-')) {
    const compact = s.replace(/[:.\s-]/g, '').toLowerCase()
    check(/^[a-f0-9]{12}$/.test(compact), 'Use six hexadecimal octets.')
    const parts = compact.match(/../g)!,
      n = parseInt(parts[0], 16)
    if (id === 'mac-flags')
      return (
        (n & 1 ? 'Multicast' : 'Unicast') +
        '\n' +
        (n & 2 ? 'Locally administered' : 'Universally administered')
      )
    if (id === 'mac-eui') {
      parts[0] = hex(n ^ 2)
      parts.splice(3, 0, 'ff', 'fe')
      return parts.join('').match(/..../g)!.join(':')
    }
    return mode === 'Colon'
      ? parts.join(':')
      : mode === 'Dash'
        ? parts.join('-').toUpperCase()
        : mode === 'Cisco'
          ? compact.match(/..../g)!.join('.')
          : compact
  }
  if (id === 'ip-mask') {
    const family = mode === 'IPv4' ? ip.IPv4 : ip.IPv6
    if (/^\d{1,3}$/.test(s)) return family.subnetMaskFromPrefixLength(Number(s)).toString()
    const bits = family.parse(s).prefixLengthFromSubnetMask()
    check(bits !== null, 'Use a contiguous subnet mask.')
    return String(bits)
  }
  if (id === 'ipv6-block' || id === 'cidr-overlap' || id === 'cidr-split') {
    const a = block(s)
    if (id === 'ipv6-block') {
      check(a.bits === 128, 'Enter an IPv6 network.')
      return (
        'First  ' +
        format(a.start, a.bits) +
        '\nLast  ' +
        format(a.end, a.bits) +
        '\nAddresses  ' +
        a.size
      )
    }
    if (id === 'cidr-overlap') {
      const b = block(t)
      check(a.bits === b.bits, 'Match address families.')
      return a.start > b.end || b.start > a.end
        ? 'Disjoint'
        : a.size === b.size
          ? 'Equal'
          : a.size > b.size
            ? 'First contains second'
            : 'Second contains first'
    }
    const next = Number(t)
    check(
      /^\d+$/.test(t) && next > a.prefix && next <= Math.min(a.prefix + 10, a.bits),
      'Choose a longer prefix producing at most 1,024 subnets.'
    )
    const step = 1n << BigInt(a.bits - next)
    return Array.from(
      { length: 2 ** (next - a.prefix) },
      (_, i) => format(a.start + BigInt(i) * step, a.bits) + '/' + next
    ).join('\n')
  }
  if (id === 'ip-number' && mode.startsWith('Integer')) {
    check(/^\d{1,39}$/.test(s) && BigInt(s) < 2n ** 128n, 'Use an unsigned 128-bit integer.')
    return format(BigInt(s), 128)
  }
  const { addr, bytes, n, bits } = parse(s)
  switch (id) {
    case 'ip-kind':
      return [addr.kind(), addr.range(), addr.toString()].join('\n')
    case 'ip-binary':
      return (
        bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ') + '\n' + bytes.map(hex).join(' ')
      )
    case 'ip-number':
      check(bits === 128, 'Use an IPv6 address.')
      return String(n)
    case 'ip-map':
      return addr instanceof ip.IPv4
        ? addr.toIPv4MappedAddress().toString()
        : addr.toIPv4Address().toString()
    case 'ip-reverse':
      return bits === 32
        ? bytes.reverse().join('.') + '.in-addr.arpa.'
        : bytes.map(hex).join('').split('').reverse().join('.') + '.ip6.arpa.'
    case 'cidr-contains': {
      const range = block(t)
      check(range.bits === bits, 'Match address families.')
      return n >= range.start && n <= range.end ? 'Inside' : 'Outside'
    }
    default: {
      const b = parse(t)
      check(bits === b.bits, 'Match address families.')
      if (id === 'ip-distance') return String((n > b.n ? n - b.n : b.n - n) + 1n)
      const different = BigInt(n === b.n ? 0 : (n ^ b.n).toString(2).length)
      return format((n >> different) << different, bits) + '/' + (bits - Number(different))
    }
  }
}
