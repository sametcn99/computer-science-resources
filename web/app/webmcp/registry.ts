export type Tool = {
  name: string
  description: string
  inputSchema: object
  outputSchema: object
  annotations: { readOnlyHint: boolean; untrustedContentHint: boolean; consequentialHint?: boolean }
  execute: (input: unknown, options?: { signal?: AbortSignal }) => Promise<unknown>
}
type ModernTool = Pick<Tool, 'name' | 'execute'> & {
  naturalLanguageProperties: Pick<Tool, 'description' | 'inputSchema' | 'outputSchema'> & {
    annotations: {
      effectHint: 'none' | 'modifies' | 'consequential'
      outputTrustHint: 'untrusted' | 'unknown'
      audienceHint: 'user'
    }
  }
}
type Registry<T = Tool> = {
  registerTool: (tool: T, options: { signal: AbortSignal }) => void | Promise<void>
  waitForToolsUntil?: (ready: Promise<unknown>) => void
}

export function adaptRegistry(
  modern?: Registry<ModernTool>,
  legacy?: Registry
): Registry | undefined {
  if (typeof modern?.registerTool === 'function')
    return {
      registerTool(
        { name, execute, description, inputSchema, outputSchema, annotations },
        options
      ) {
        const { readOnlyHint, consequentialHint, untrustedContentHint } = annotations
        return modern.registerTool(
          {
            name,
            execute,
            naturalLanguageProperties: {
              description,
              inputSchema,
              outputSchema,
              annotations: {
                effectHint: consequentialHint
                  ? 'consequential'
                  : readOnlyHint
                    ? 'none'
                    : 'modifies',
                outputTrustHint: untrustedContentHint ? 'untrusted' : 'unknown',
                audienceHint: 'user'
              }
            }
          },
          options
        )
      },
      waitForToolsUntil: modern.waitForToolsUntil?.bind(modern)
    }
  if (typeof legacy?.registerTool === 'function') return legacy
}

export function browserRegistry() {
  return adaptRegistry(
    (window as Window & { toolManager?: Registry<ModernTool> }).toolManager,
    (document as Document & { modelContext?: Registry }).modelContext
  )
}

// One signal owns the entire group, including registrations still pending on failure.
export function registerGroup(
  registry: Registry,
  load: (signal: AbortSignal) => Promise<Tool[]>,
  report: (ok: boolean) => void
) {
  const controller = new AbortController()
  const { signal } = controller
  const ready = Promise.resolve()
    .then(() => load(signal))
    .then(async (tools) => {
      if (signal.aborted) return
      if (!tools.length) throw Error('No tools')
      await Promise.all(tools.map((tool) => registry.registerTool(tool, { signal })))
      if (!signal.aborted) report(true)
    })
    .catch(() => {
      if (signal.aborted) return
      controller.abort()
      report(false)
    })
  registry.waitForToolsUntil?.(ready)
  return () => controller.abort()
}
