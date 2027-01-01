// Wait out short Compose restarts before forwarding private traffic.
// Never replay a session, signed request, or write after sending it.
const pending = new Map<string, Promise<void>>()
async function waitFor(origin: string) {
  const limit = AbortSignal.timeout(12000)
  for (;;) {
    limit.throwIfAborted()
    try {
      const response = await fetch(new URL('/health', origin), {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([limit, AbortSignal.timeout(800)])
      })
      await response.body?.cancel()
      if (response.ok) return
    } catch {
      limit.throwIfAborted()
    }
    await Bun.sleep(250)
  }
}
export function backendReady(origin: string) {
  if (process.env.CSBUDDY_BACKEND_WAIT !== '1') return
  let check = pending.get(origin)
  if (!check) {
    check = waitFor(origin).finally(() => pending.delete(origin))
    pending.set(origin, check)
  }
  return check
}
