import { parse } from 'tldts'
import ipaddr from 'ipaddr.js'
export function publicAddress(address: string) {
  return ipaddr.IPv4.isValid(address) && ipaddr.parse(address).range() === 'unicast'
}

export function domain(url: URL) {
  const { domain, isIcann, isPrivate } = parse(url.hostname, { allowPrivateDomains: true })
  return isIcann || isPrivate ? domain : null
}

export const maxUrlLength = 4096

export async function publicDestination(url: URL, signal: AbortSignal) {
  if (
    url.href.length > maxUrlLength ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !domain(url)
  )
    throw Error('Invalid destination')

  signal.throwIfAborted()
  const [resolved] = await Bun.dns.lookup(url.hostname, { family: 4, backend: 'system' })
  if (!resolved || !publicAddress(resolved.address)) throw Error('Non-public address')
  const address = new URL(url)
  address.hostname = resolved.address
  return address
}
