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

// Only a host change starts a new position, regardless of run or page size.
export function sourceSlots(urls: string[]) {
  const starts: number[] = []
  let previous = ''
  for (const [index, url] of urls.entries()) {
    const host = sourceHost(url)
    if (host !== previous) starts.push(index)
    previous = host
  }
  return starts
}

export function slotWindow(starts: number[], total: number, requested: number, size: number) {
  const page = Math.min(requested, Math.max(1, Math.ceil(starts.length / size)))
  const offset = (page - 1) * size
  const start = starts[offset] ?? 0
  const end = starts[offset + size] ?? total
  // Send only stack lengths and local row offsets for this window.
  const stacks: Record<number, number> = {}
  for (let i = offset; i < Math.min(offset + size, starts.length); i++) {
    const length = (starts[i + 1] ?? total) - starts[i]
    if (length > 1) stacks[starts[i] - start] = length
  }
  return { page, slots: starts.length, start, end, stacks }
}

export function sourcePage(urls: string[], requested: number, size: number) {
  return slotWindow(sourceSlots(urls), urls.length, requested, size)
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
