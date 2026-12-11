export function sourceHost(url: string) {
  return new URL(url).hostname.replace(/^www\./, '')
}

// Singleton positions are implicit. Only consecutive runs change the virtual layout.
export function sourceRuns(urls: string[]) {
  const runs: [number, number][] = []
  let previous = ''
  let start = 0
  for (const [index, url] of urls.entries()) {
    const source = sourceHost(url)
    if (source !== previous) {
      if (index - start > 1) runs.push([start, index - start])
      start = index
      previous = source
    }
  }
  if (urls.length - start > 1) runs.push([start, urls.length - start])
  return runs
}

// A collapsed run takes one position in pagination, regardless of its length.
export function sourcePage(urls: string[], requested: number, size: number) {
  const starts: number[] = []
  let previous = ''
  for (const [index, url] of urls.entries()) {
    const host = sourceHost(url)
    if (host !== previous) starts.push(index)
    previous = host
  }
  const page = Math.min(requested, Math.max(1, Math.ceil(starts.length / size)))
  return {
    page,
    slots: starts.length,
    start: starts[(page - 1) * size] ?? 0,
    end: starts[page * size] ?? urls.length
  }
}
