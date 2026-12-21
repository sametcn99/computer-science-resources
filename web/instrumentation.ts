export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    (process.env.CSBUDDY_OUTBOUND_DB || process.env.CSBUDDY_STORAGE)
  ) {
    const { registerResponses } = await import('./app/metrics/responses')
    registerResponses()
    const { review } = await import('./app/metrics/quality')
    const { purge, counters } = await import('./app/rss/metrics')
    const { local, clean, failure } = await import('./app/metrics/store')
    const cleanup = () => {
      try {
        clean(local())
        review([local(), counters()])
      } catch {
        failure()
      }
    }
    cleanup()
    setInterval(cleanup, 60000).unref()
    purge()
    setInterval(() => purge(), 60000).unref()
  }
}
