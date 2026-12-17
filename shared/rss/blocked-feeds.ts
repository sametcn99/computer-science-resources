// The worker and the subscription directory must match the same endpoint rules.
export function feedBlocklist(rules: { url: string; query?: Record<string, string> }[]) {
  const blockedFeeds = rules.map((r) => ({ ...r, url: new URL(r.url).href }))
  return (href: string) => {
    const endpoint = URL.parse(href)
    return (
      !!endpoint &&
      blockedFeeds.some(
        (r) =>
          endpoint.origin + endpoint.pathname === r.url &&
          Object.entries(r.query ?? {}).every(
            ([key, value]) => endpoint.searchParams.get(key) === value
          )
      )
    )
  }
}
