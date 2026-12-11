import { z } from 'zod'
import { maxQuery, search } from '../agent-content'
import { readJsonBody } from '../request-json'
import { origin } from '../shared'
import { a2aInputMode, a2aOutputModes, a2aProtocolVersion } from './card'

const envelope = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1),
  params: z.unknown().optional()
})
const part = z.object({
  text: z.string().optional(),
  raw: z.string().optional(),
  url: z.string().optional(),
  data: z.unknown().optional(),
  mediaType: z.string().optional()
})
const sendMessage = z.object({
  message: z.object({
    role: z.literal('ROLE_USER'),
    messageId: z.string().min(1),
    taskId: z.string().optional(),
    contextId: z.string().optional(),
    parts: z.array(part).min(1)
  }),
  configuration: z
    .object({
      acceptedOutputModes: z.array(z.string()).optional(),
      taskPushNotificationConfig: z.unknown().optional()
    })
    .optional()
})
const query = z.string().trim().min(1).max(maxQuery)
const taskRequest = z.object({ id: z.string().min(1) })
const listRequest = z.object({ pageSize: z.number().int().min(1).max(100).default(50) })
const pushMethods = new Set([
  'CreateTaskPushNotificationConfig',
  'GetTaskPushNotificationConfig',
  'ListTaskPushNotificationConfigs',
  'DeleteTaskPushNotificationConfig'
])

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
type RpcId = string | number | null
function error(id: RpcId, code: number, message: string, status = 200) {
  return Response.json({ jsonrpc: '2.0', id, error: { code, message } }, { status, headers })
}
function result(id: RpcId, value: unknown) {
  return Response.json({ jsonrpc: '2.0', id, result: value }, { headers })
}

export async function POST(request: Request) {
  const caller = request.headers.get('origin')
  const requestUrl = new URL(request.url)
  if (
    caller &&
    caller !== origin &&
    !(process.env.NODE_ENV === 'development' && caller === requestUrl.origin)
  )
    return error(null, -32600, 'Origin is not allowed.', 403)
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    return error(null, -32600, 'Use application/json for JSON-RPC.', 415)

  const body = await readJsonBody(request, 8192)
  if ('status' in body)
    return error(null, body.status === 413 ? -32600 : -32700, body.message, body.status)
  const parsed = envelope.safeParse(body.data)
  if (!parsed.success) return error(null, -32600, 'Invalid JSON-RPC request.')
  const { id, method, params } = parsed.data
  if (id === undefined) return new Response(null, { status: 204, headers })
  const version = request.headers.get('a2a-version') ?? requestUrl.searchParams.get('A2A-Version')
  if (version !== a2aProtocolVersion)
    return error(id, -32009, 'Use A2A-Version: ' + a2aProtocolVersion + '.')

  if (method === 'SendStreamingMessage' || method === 'SubscribeToTask')
    return error(id, -32004, 'Streaming is not supported.')
  if (pushMethods.has(method)) return error(id, -32003, 'Push notifications are not supported.')
  if (method === 'GetExtendedAgentCard') return error(id, -32004, 'Use the public Agent Card.')
  if (method === 'GetTask' || method === 'CancelTask')
    return taskRequest.safeParse(params).success
      ? error(id, -32001, 'Task not found.')
      : error(id, -32602, 'A task ID is required.')
  if (method === 'ListTasks') {
    const list = listRequest.safeParse(params ?? {})
    if (!list.success) return error(id, -32602, 'Page size must be an integer between 1 and 100.')
    return result(id, { tasks: [], totalSize: 0, pageSize: list.data.pageSize, nextPageToken: '' })
  }
  if (method !== 'SendMessage') return error(id, -32601, 'Method not found.')

  const input = sendMessage.safeParse(params)
  if (!input.success) return error(id, -32602, 'Send a user message with a message ID and parts.')
  const { message, configuration } = input.data
  if (message.taskId) return error(id, -32001, 'Task not found.')
  if (configuration?.taskPushNotificationConfig != null)
    return error(id, -32003, 'Push notifications are not supported.')
  if (
    message.parts.some(
      ({ text, raw, url, data, mediaType }) =>
        text === undefined ||
        raw !== undefined ||
        url !== undefined ||
        data !== undefined ||
        (mediaType !== undefined && mediaType !== a2aInputMode)
    )
  )
    return error(id, -32005, 'Send the search terms as text/plain parts.')
  const accepted = configuration?.acceptedOutputModes
  const mediaType = a2aOutputModes.find((mode) => !accepted?.length || accepted.includes(mode))
  if (!mediaType) return error(id, -32005, 'Accept text/markdown or text/plain output.')
  const term = query.safeParse(message.parts.map(({ text }) => text).join(' '))
  if (!term.success)
    return error(id, -32602, 'The search query must contain 1–' + maxQuery + ' characters.')

  try {
    return result(id, {
      message: {
        messageId: crypto.randomUUID(),
        role: 'ROLE_AGENT',
        parts: [{ text: await search(term.data), mediaType }]
      }
    })
  } catch (cause) {
    console.error('A2A catalog search failed', cause)
    return error(id, -32603, 'Catalog search is temporarily unavailable.')
  }
}
