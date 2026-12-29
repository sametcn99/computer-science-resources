export const lifetime = 30 * 86400000
export const webOrigin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://csbuddy.dev').origin

export function referralUrl(href: string, campaign?: string, content?: string) {
  const url = new URL(href)
  if (signed(url)) return href
  const extra = new URLSearchParams()
  for (const [key, value] of Object.entries({
    utm_source: new URL(webOrigin).hostname,
    utm_medium: 'referral',
    utm_campaign: campaign,
    utm_content: content
  }))
    if (value && !url.searchParams.has(key)) extra.set(key, value)
  if (extra.size) url.search += (url.search ? '&' : '?') + extra.toString()
  return url.href
}

export function deadline(id: string) {
  return /^[0-9a-z]{8,10}-[a-f0-9]{32}$/.test(id) ? Number.parseInt(id.split('-')[0], 36) : 0
}

export function signed(url: URL) {
  return [...url.searchParams.keys()].some((k) =>
    /^(?:.*[-_])?(signature|sig|token|policy|expires|auth|hmac|jwt)$/i.test(k)
  )
}

export function articleIdentity(value: string) {
  const url = new URL(value)
  url.hash = ''
  if (!signed(url))
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key)
  return url.search ? url.href : url.href.replace(/\/$/, '')
}
