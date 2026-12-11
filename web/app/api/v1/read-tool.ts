import { executeTool } from '../../webmcp/tools'
import { definitions, type ToolName } from '../../webmcp/schema'

// Convert HTTP query values to the same inputs the browser tools validate.
export function readTool(tool: ToolName, request: Request, path: Record<string, string> = {}) {
  const schema =
    definitions.find((definition) => definition.name === tool)!.inputSchema.properties ?? {}
  const params = new URL(request.url).searchParams
  const input: Record<string, unknown> = Object.assign(Object.create(null), path)
  for (const key of new Set(params.keys())) {
    const field = Object.hasOwn(schema, key) ? schema[key] : undefined
    if (!field || typeof field !== 'object' || Object.hasOwn(path, key))
      return Response.json({ error: 'Unknown query parameter: ' + key }, { status: 400 })
    const values = params.getAll(key)
    if (field.type === 'array') input[key] = values
    else {
      if (values.length !== 1)
        return Response.json({ error: 'Provide one value for ' + key + '.' }, { status: 400 })
      input[key] =
        field.type === 'integer' && /^[0-9]+$/.test(values[0]) ? Number(values[0]) : values[0]
    }
  }
  return executeTool({ tool, input })
}
