export async function conditional(
  request: Request,
  response: Response,
  cacheControl = 'public, no-cache'
) {
  if (!response.ok) return response
  const body = await response.arrayBuffer()
  const etag = '"' + Bun.SHA256.hash(body, 'hex') + '"'
  const headers = new Headers(response.headers)
  headers.set('ETag', etag)
  headers.set('Cache-Control', cacheControl)
  const match = request.headers
    .get('if-none-match')
    ?.split(',')
    .some((value) => value.trim().replace(/^W\//, '') === etag || value.trim() === '*')
  return new Response(match ? null : body, { headers, status: match ? 304 : 200 })
}
