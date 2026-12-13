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

// Numbered pages bound both visible groups and the raw HTML behind them.
// A long run continues on the next page. Virtual scrolling keeps its own full runs.
export const maxPageRows = 96
export function sourceSlots(urls: string[], size: number) {
  const starts: number[] = []
  const offsets = [0]
  let previous = ''
  let first = 0
  for (const [index, url] of urls.entries()) {
    const host = sourceHost(url)
    const group = host !== previous
    if (index - first === maxPageRows || (group && starts.length - offsets.at(-1)! === size)) {
      offsets.push(starts.length)
      first = index
    }
    if (group || index === first) starts.push(index)
    previous = host
  }
  return { starts, offsets }
}

export function slotWindow(
  { starts, offsets }: ReturnType<typeof sourceSlots>,
  total: number,
  requested: number
) {
  const page = Math.min(requested, offsets.length)
  const offset = offsets[page - 1]
  const next = offsets[page] ?? starts.length
  const start = starts[offset] ?? 0
  const end = starts[next] ?? total
  const stacks: Record<number, number> = {}
  for (let i = offset; i < next; i++) {
    const length = (starts[i + 1] ?? total) - starts[i]
    if (length > 1) stacks[starts[i] - start] = length
  }
  return { page, pageCount: offsets.length, slots: starts.length, start, end, stacks }
}

export function sourcePage(urls: string[], requested: number, size: number) {
  return slotWindow(sourceSlots(urls, size), urls.length, requested)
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
