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

// Plan the complete ordered collection before slicing. A run that can fill a
// whole page stays browsable as individual cards, even at either cut edge.
export function sourceSlots(urls: string[], size: number) {
  const starts: number[] = []
  for (let start = 0; start < urls.length; ) {
    const host = sourceHost(urls[start])
    let end = start + 1
    while (end < urls.length && sourceHost(urls[end]) === host) end++
    starts.push(start)
    if (end - start >= size || (start === 0 && end === urls.length))
      for (let i = start + 1; i < end; i++) starts.push(i)
    start = end
  }
  return starts
}

export function slotWindow(starts: number[], total: number, requested: number, size: number) {
  const page = Math.min(requested, Math.max(1, Math.ceil(starts.length / size)))
  const offset = (page - 1) * size
  const start = starts[offset] ?? 0
  const end = starts[offset + size] ?? total
  // Local indices let the renderer distinguish a short stack from the tail
  // of a long run, without sending the entire collection to the client.
  const stacks: Record<number, number> = {}
  for (let i = offset; i < Math.min(offset + size, starts.length); i++) {
    const length = (starts[i + 1] ?? total) - starts[i]
    if (length > 1) stacks[starts[i] - start] = length
  }
  return { page, slots: starts.length, start, end, stacks }
}

export function sourcePage(urls: string[], requested: number, size: number) {
  return slotWindow(sourceSlots(urls, size), urls.length, requested, size)
}

// Count all members of the last visible group so the next cursor starts at a new source.
export function groupedLength<T>(rows: Iterable<T>, limit: number, source: (row: T) => string) {
  let previous: string | undefined
  let groups = 0
  let length = 0
  for (const row of rows) {
    const key = source(row)
    if (key !== previous && ++groups > limit) break
    previous = key
    length++
  }
  return length
}
