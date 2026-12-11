// Optional Bun preload for a local Next server. No HTTP endpoint or request data.
import { appendFileSync } from 'node:fs'

const output = Bun.env.CSBUDDY_METRICS
if (output) {
  let previous = performance.now()
  let cpu = process.cpuUsage()
  let start = previous
  let peak = 0
  setInterval(() => {
    const now = performance.now()
    peak = Math.max(peak, now - previous - 50)
    previous = now
    if (now - start < 1000) return
    const used = process.cpuUsage(cpu)
    const cpuCores = (used.system + used.user) / 1000 / (now - start)
    const { rss, heapUsed } = process.memoryUsage()
    appendFileSync(
      output,
      JSON.stringify({ timestamp: Date.now(), cpuCores, rss, heapUsed, maxTimerDrift: peak }) + '\n'
    )
    peak = 0
    start = now
    cpu = process.cpuUsage()
  }, 50).unref()
}
