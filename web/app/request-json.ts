export async function readJsonBody(
  request: Request,
  limit: number
): Promise<{ data: unknown } | { status: 400 | 413; message: string }> {
  const tooLarge = { status: 413, message: 'Request body is too large.' } as const
  if (Number(request.headers.get('content-length')) > limit) return tooLarge
  const reader = request.body?.getReader()
  if (!reader) return { status: 400, message: 'Request body is required.' }

  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let body = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) {
        void reader.cancel().catch(() => {})
        return tooLarge
      }
      body += decoder.decode(value, { stream: true })
    }
    return { data: JSON.parse(body + decoder.decode()) }
  } catch {
    void reader.cancel().catch(() => {})
    return { status: 400, message: 'Request body must be valid JSON.' }
  } finally {
    reader.releaseLock()
  }
}
