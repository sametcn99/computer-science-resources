'use client'

import { useEffect } from 'react'
import type { definitions } from './schema'

const endpoint = '/api/webmcp'

type Definition = (typeof definitions)[number]
type Registry = {
  registerTool: (
    tool: Definition & {
      execute: (input: unknown, options?: { signal?: AbortSignal }) => Promise<unknown>
    },
    options: { signal: AbortSignal }
  ) => void | Promise<void>
  waitForToolsUntil?: (ready: Promise<unknown>) => void
}

export function WebMcpTools() {
  useEffect(() => {
    const registry = (document as Document & { modelContext?: Registry }).modelContext
    if (!registry) return
    const registration = new AbortController()
    const { signal } = registration
    const ready = fetch(endpoint, { credentials: 'omit', signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load WebMCP tool definitions')
        const tools: Definition[] = await response.json()
        if (signal.aborted) return
        await Promise.all(
          tools.map(async (tool) =>
            registry.registerTool(
              {
                ...tool,
                async execute(input, options) {
                  const signal = options?.signal
                  try {
                    const response = await fetch(endpoint, {
                      method: 'POST',
                      credentials: 'omit',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ tool: tool.name, input }),
                      signal
                    })
                    return await response.json()
                  } catch (error) {
                    if (signal?.aborted) throw error
                    return { error: 'CSBuddy could not load this result. Try again.' }
                  }
                }
              },
              { signal }
            )
          )
        )
      })
      .catch((error: unknown) => {
        if (!signal.aborted) console.warn('Could not register CSBuddy WebMCP tools', error)
      })
    registry.waitForToolsUntil?.(ready)
    return () => registration.abort()
  }, [])
  return null
}
