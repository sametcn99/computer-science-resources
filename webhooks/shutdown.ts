// Stop admitting work before closing SQLite. Leave time for Docker's final stop deadline.
export function drainOnSignal(
  server: { stop(closeActiveConnections: boolean): Promise<void> },
  db: { close(): void }
) {
  let draining = false
  const timers = new Set<ReturnType<typeof setInterval>>()
  const tasks = new Set<Promise<unknown>>()
  async function track<T>(work: () => Promise<T>) {
    if (draining) return
    const task = work()
    tasks.add(task)
    try {
      return await task
    } finally {
      tasks.delete(task)
    }
  }
  function every(work: () => Promise<void>, delay: number) {
    let active = false
    timers.add(
      setInterval(async () => {
        if (active || draining) return
        active = true
        try {
          await track(work)
        } catch {
          console.error('Background maintenance failed')
        } finally {
          active = false
        }
      }, delay)
    )
  }
  async function stop() {
    if (draining) return
    draining = true
    const start = performance.now()
    for (const timer of timers) clearInterval(timer)
    setTimeout(() => {
      console.error('Shutdown deadline exceeded')
      process.exit(1)
    }, 8500).unref()
    await Promise.all([server.stop(false), Promise.allSettled(tasks)])
    db.close()
    console.log('Shutdown completed in %d ms', Math.round(performance.now() - start))
    process.exit(0)
  }
  process.on('SIGTERM', stop)
  process.on('SIGINT', stop)
  return {
    track,
    every,
    get draining() {
      return draining
    }
  }
}
