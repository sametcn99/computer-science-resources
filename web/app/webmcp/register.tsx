'use client'
import { useEffect } from 'react'
import { create } from 'zustand'
import { browserRegistry, registerGroup, type Tool } from './registry'

export const useRegistration = create<{
  connections: 'ready' | 'off' | 'failed'
  status: 'pending' | 'unsupported' | 'failed' | 'ready'
  management: boolean
  local: 'archive' | 'rss' | 'off' | 'failed'
}>(() => ({ status: 'pending', connections: 'off', management: false, local: 'off' }))
const endpoint = '/api/webmcp'
async function load(signal: AbortSignal): Promise<Tool[]> {
  const response = await fetch(endpoint + '?v=2', { credentials: 'omit', signal })
  if (!response.ok) throw Error()
  const tools: Omit<Tool, 'execute'>[] = await response.json()
  return tools.map((tool) => ({
    ...tool,
    async execute(input, options) {
      const request = options?.signal ? AbortSignal.any([signal, options.signal]) : signal
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: tool.name, input }),
          signal: request
        })
        const data = await response.json()
        return response.ok ? data : { ...data, status: response.status }
      } catch (error) {
        if (request.aborted) throw error
        return { error: 'CSBuddy could not load this result. Try again.' }
      }
    }
  }))
}
export function WebMcpTools() {
  useEffect(() => {
    const registry = browserRegistry()
    if (!registry) {
      useRegistration.setState({ status: 'unsupported' })
      return
    }
    const stop = registerGroup(registry, load, (ok) =>
      useRegistration.setState({ status: ok ? 'ready' : 'failed' })
    )
    queueMicrotask(() => window.dispatchEvent(new Event('csbuddy:tools-mounted')))
    return () => {
      stop()
      useRegistration.setState({ status: 'pending' })
    }
  }, [])
  return null
}
