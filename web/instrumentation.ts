export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    (process.env.CSBUDDY_OUTBOUND_DB || process.env.CSBUDDY_STORAGE)
  ) {
    const { purge } = await import('./app/rss/metrics')
    purge()
    setInterval(() => purge(), 60000).unref()
  }
}
