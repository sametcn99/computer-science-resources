// Derive permanent paths from the URL, independent of names, order and categories.
export function slugFor(url: string) {
  const { hostname, pathname } = new URL(url)
  if (url === 'https://' + hostname + '/') return hostname
  const stem = pathname
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 54)
    .replace(/^-|-$/g, '')
  const digest = Bun.SHA256.hash(url, 'hex').slice(0, 10)
  return [hostname, stem, digest].filter(Boolean).join('-')
}
