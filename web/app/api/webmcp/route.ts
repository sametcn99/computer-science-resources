import { readJsonBody } from '../../request-json'
import { definitions } from '../../webmcp/schema'

const maxBodySize = 8192

export function GET() {
  return Response.json(definitions, {
    headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' }
  })
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    return Response.json({ error: 'Expected an application/json request.' }, { status: 415 })
  const body = await readJsonBody(request, maxBodySize)
  if ('status' in body) return Response.json({ error: body.message }, { status: body.status })
  const { executeTool } = await import('../../webmcp/tools')
  return executeTool(body.data)
}
