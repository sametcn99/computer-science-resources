import { z } from 'zod'
import { resultSchema } from './results'
import type { Tool } from './registry'

export function pageTool<T extends z.ZodObject>(
  name: string,
  description: string,
  input: T,
  output: z.ZodType,
  lifetime: AbortSignal,
  readOnlyHint: boolean,
  run: (data: z.output<T>, signal: AbortSignal) => unknown
): Tool {
  return {
    name,
    description,
    inputSchema: input.toJSONSchema({ io: 'input' }),
    outputSchema: resultSchema(output),
    annotations: { readOnlyHint, untrustedContentHint: true },
    async execute(value, options) {
      const signal = options?.signal ? AbortSignal.any([lifetime, options.signal]) : lifetime
      signal.throwIfAborted()
      const parsed = input.safeParse(value)
      if (!parsed.success)
        return {
          error: 'Check the input schema.',
          fields: parsed.error.issues.map((i) => i.path.join('.')).slice(0, 6)
        }
      try {
        return await run(parsed.data, signal)
      } catch (error) {
        if (signal.aborted) throw error
        return { error: 'Could not load the requested data. Check the page and retry.' }
      }
    }
  }
}
export function publicContext(lifetime: AbortSignal, context: () => Record<string, unknown>) {
  return pageTool(
    'get_current_context',
    'Ask permission to share the open public collection and price or RSS topic, source and time filters. Excludes search text, saved items and history.',
    z.strictObject({}),
    z.object({
      area: z.enum(['archive', 'rss']),
      collection: z.string().optional(),
      price: z.string().optional(),
      slug: z.string().optional(),
      topics: z.array(z.string()).optional(),
      sources: z.array(z.string()).optional(),
      days: z.string().optional(),
      window: z.string().optional(),
      oldest: z.boolean().optional()
    }),
    lifetime,
    true,
    (_, signal) => {
      const data = context()
      if (!window.confirm('Share these public filters with your agent?\n' + JSON.stringify(data)))
        return { cancelled: true }
      signal.throwIfAborted()
      return data
    }
  )
}
