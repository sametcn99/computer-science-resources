import { readJsonBody } from '../../../../request-json'
import { executeTool } from '../../../../webmcp/tools'

export function OPTIONS() {
  return new Response(null, { status: 204 })
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    return Response.json({ error: 'Expected application/json.' }, { status: 415 })
  const body = await readJsonBody(request, 8192)
  if ('status' in body) return Response.json({ error: body.message }, { status: body.status })
  return executeTool({ tool: 'get_resource_details_batch', input: body.data })
}
