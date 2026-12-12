'use client'

import { useEffect } from 'react'
import type { definitions } from './schema'

import { create } from 'zustand'
export const useRegistration = create<{
  connections: 'ready' | 'off' | 'failed'
  status: 'pending' | 'unsupported' | 'failed' | 'ready'
}>(() => ({ status: 'pending', connections: 'off' }))
const endpoint = '/api/webmcp'

type Definition = (typeof definitions)[number]
type Registry = {
  registerTool: (
    tool: {
      name: string
      description: string
      inputSchema: object
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }
      execute: (input: unknown, options?: { signal?: AbortSignal }) => Promise<unknown>
    },
    options: { signal: AbortSignal }
  ) => void | Promise<void>
  waitForToolsUntil?: (ready: Promise<unknown>) => void
}

export function browserRegistry() {
  return (document as Document & { modelContext?: Registry }).modelContext
}

export function WebMcpTools() {
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) {
      useRegistration.setState({ status: 'unsupported' })
      return
    }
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
                    const data = await response.json()
                    return response.ok ? data : { ...data, status: response.status }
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
      .then(() => {
        if (!signal.aborted) useRegistration.setState({ status: 'ready' })
      })
      .catch((error: unknown) => {
        if (!signal.aborted) useRegistration.setState({ status: 'failed' })
        if (!signal.aborted) console.warn('Could not register CSBuddy WebMCP tools', error)
      })
    registry.waitForToolsUntil?.(ready)
    return () => {
      registration.abort()
      useRegistration.setState({ status: 'pending' })
    }
  }, [])
  return null
}
