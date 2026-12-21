// URL.parse is unavailable in older browsers, including some embedded WebViews.
export function parseUrl(value: string) {
  if (!value) return null
  try {
    return new URL(value)
  } catch {
    return null
  }
}
