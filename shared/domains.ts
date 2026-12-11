import { getDomain } from 'tldts'

export function registeredDomain(host: string) {
  return getDomain(host, { allowPrivateDomains: true }) ?? host
}
