// One-time compatibility with the last pre-SQLite sitemap. Only the build needs this input.
export const legacyCommit = '8d28fa7280f033213a0cb75ac135fe33ad52791e'
export function legacyDates(bytes: Uint8Array, hashes: Map<string, string>) {
  if (
    Bun.SHA256.hash(bytes, 'hex') !==
    '803e0edcb3695fe52468dfddd715927ecf7cf4e5d2edaa593f84a2e93f8502c6'
  )
    throw Error('Unexpected legacy sitemap snapshot')
  const records: Record<string, { date: string; hash: string }> = JSON.parse(
    new TextDecoder().decode(bytes)
  )
  const dates = new Map<string, number>()
  for (const [path, record] of Object.entries(records))
    if (hashes.get(path) === record.hash) dates.set(path, Date.parse(record.date))
  return dates
}

export async function buildDates(hashes: Map<string, string>) {
  try {
    const response = await fetch(
      'https://raw.githubusercontent.com/sametcn99/computer-science-resources/' +
        legacyCommit +
        '/data/page-updates.json',
      { signal: AbortSignal.timeout(5000), redirect: 'error' }
    )
    if (!response.ok) throw Error('HTTP ' + response.status)
    return legacyDates(await response.bytes(), hashes)
  } catch {
    console.warn('Historical sitemap dates unavailable. Unknown dates will be omitted.')
    return new Map<string, number>()
  }
}
