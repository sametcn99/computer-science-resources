import { HttpError } from './download'

const minute = 60_000

export function retryDelay(error: unknown, failures: number, now: number) {
  const backoff = [15, 30, 60, 180, 360, 1440][Math.min(failures, 5)] * minute
  if (!(error instanceof HttpError) || !error.retryAfter) return backoff
  const raw = error.retryAfter
  const delay = /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - now
  return Number.isFinite(delay) ? Math.max(backoff, delay) : backoff
}
