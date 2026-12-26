import { z } from 'zod'

export const cancelled = z.object({ cancelled: z.literal(true) })
export const opened = z.object({ opened: z.literal(true), saved: z.literal(false) })
const failure = z.object({
  error: z.string(),
  fields: z.array(z.string()).optional(),
  status: z.int().optional()
})

export function resultSchema(success: z.ZodType) {
  return {
    type: 'object',
    anyOf: [success, failure, cancelled].map((schema) => {
      const { $schema: _, ...shape } = schema.toJSONSchema({ io: 'output' })
      return shape
    })
  }
}
