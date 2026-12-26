import type { Page } from 'playwright'
import Ajv from 'ajv/dist/2020'
export function localTestOrigin(port: number) {
  const url = new URL(Bun.env.SITE_URL ?? 'http://127.0.0.1:' + port)
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error('Use a loopback SITE_URL for WebMCP fixture tests.')
  return url.origin
}

type Registered = {
  name: string
  inputSchema?: object
  outputSchema?: object
  annotations?: { readOnlyHint?: boolean; consequentialHint?: boolean; effectHint?: string }
  execute?: (input: object) => Promise<unknown>
}
type Client = {
  waitForChange: () => Promise<void>
  tools: () => Promise<readonly Registered[]>
  call: (
    name: string,
    input: object
  ) => Promise<{
    raw: string
    ms: number
    outputSchema?: object
    readOnly: boolean
    consequential: boolean
  }>
}
declare global {
  interface Window {
    csbuddyTest: Client
  }
}
export async function installClient(page: Page) {
  await page.addInitScript(() => {
    type Source = EventTarget & { tools: readonly Registered[] }
    let source: Source | undefined
    function modern() {
      const w = window as Window & {
        toolManager?: object
        ToolSource?: new (win: Window) => Source
      }
      if (w.toolManager && w.ToolSource) source ??= new w.ToolSource(window)
      return source
    }
    const legacy = () =>
      (
        document as Document & {
          modelContext?: {
            getTools: () => Promise<Registered[]>
            executeTool: (tool: Registered, input: object) => Promise<string>
          }
        }
      ).modelContext
    const tools = async () => modern()?.tools ?? (await legacy()?.getTools()) ?? []
    window.csbuddyTest = {
      tools,
      waitForChange: () =>
        new Promise<void>((resolve) => {
          const target = modern()
          const finish = () => {
            target?.removeEventListener('change', finish)
            clearTimeout(timer)
            resolve()
          }
          const timer = setTimeout(finish, target ? 250 : 35)
          target?.addEventListener('change', finish, { once: true })
        }),
      async call(name, input) {
        const tool = (await tools()).find((t) => t.name === name)
        if (!tool) throw Error('Missing ' + name)
        const start = performance.now()
        const data = tool.execute
          ? await tool.execute(input)
          : await legacy()!.executeTool(tool, input)
        const ms = performance.now() - start
        const a = tool.annotations
        return {
          ms,
          raw: typeof data === 'string' ? data : JSON.stringify(data),
          outputSchema: tool.outputSchema,
          readOnly: a?.effectHint === 'none' || !!a?.readOnlyHint,
          consequential: a?.effectHint === 'consequential' || !!a?.consequentialHint
        }
      }
    }
  })
}

export async function waitForTools(page: Page, names: string[], absent: string[] = []) {
  return page.evaluate(
    async ({ names, absent }) => {
      const end = performance.now() + 12000
      let found: string[] = []
      do {
        found = (await window.csbuddyTest.tools()).map((t) => t.name)
        if (
          names.every((name) => found.filter((t) => t === name).length === 1) &&
          absent.every((name) => !found.includes(name))
        )
          return performance.now()
        await window.csbuddyTest.waitForChange()
      } while (performance.now() < end)
      throw Error(
        'Expected ' +
          names.join(',') +
          ' without ' +
          absent.join(',') +
          ' but found ' +
          found.join(',')
      )
    },
    { names, absent }
  )
}
const validators = new Map<string, ReturnType<Ajv['compile']>>()
const ajv = new Ajv({ strict: false, validateFormats: false })
export function validateOutput(name: string, schema: object | undefined, value: unknown) {
  if (!schema) throw Error('Missing output schema for ' + name)
  const key = JSON.stringify(schema)
  const validate = validators.get(key) ?? ajv.compile(schema)
  validators.set(key, validate)
  if (!validate(value)) throw Error(name + ' result: ' + ajv.errorsText(validate.errors))
}
export async function invokeTool(page: Page, name: string, input: object = {}, readOnly = true) {
  const result = await page.evaluate(({ name, input }) => window.csbuddyTest.call(name, input), {
    name,
    input
  })
  if (result.readOnly !== readOnly || result.consequential !== (name === 'manage_rss_connection'))
    throw Error('Incorrect effect for ' + name)
  const value = JSON.parse(result.raw)
  validateOutput(name, result.outputSchema, value)
  return value
}
