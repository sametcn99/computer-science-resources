import { expect, test } from 'bun:test'
import { adaptRegistry, registerGroup, type Tool } from '../web/app/webmcp/registry'
import { rssTools } from '../web/app/webmcp/rss-tools'
import { defaults } from '../web/app/rss/filters'
import { catalogTools } from '../web/app/webmcp/catalog-tools'
const tool: Tool = {
  name: 'read',
  description: 'Read',
  inputSchema: { type: 'object' },
  outputSchema: { type: 'object' },
  annotations: { readOnlyHint: true, untrustedContentHint: true },
  execute: async (input) => input
}

test('prefer one ToolManager registration with nested schemas and hints', async () => {
  const rows: object[] = []
  const modern = adaptRegistry(
    {
      registerTool: (t) => {
        rows.push(t)
      }
    },
    {
      registerTool: () => {
        throw Error('legacy called')
      }
    }
  )!
  for (const [readOnlyHint, consequentialHint, effectHint] of [
    [true, false, 'none'],
    [false, false, 'modifies'],
    [false, true, 'consequential']
  ] as const) {
    await modern.registerTool(
      { ...tool, annotations: { readOnlyHint, consequentialHint, untrustedContentHint: true } },
      { signal: new AbortController().signal }
    )
    expect(rows.at(-1)).toMatchObject({
      name: tool.name,
      naturalLanguageProperties: {
        description: tool.description,
        outputSchema: tool.outputSchema,
        inputSchema: tool.inputSchema,
        annotations: { effectHint, outputTrustHint: 'untrusted', audienceHint: 'user' }
      }
    })
  }
  expect(rows.length).toBe(3)
  expect(adaptRegistry()).toBeUndefined()
})
test('roll back partial registration, then retry and release on teardown', async () => {
  const active = new Set<string>()
  const results: boolean[] = []
  let ready: Promise<unknown> | undefined
  const registry = adaptRegistry(undefined, {
    registerTool(t, { signal }) {
      if (t.name === 'fail') return Promise.reject(Error())
      active.add(t.name)
      signal.addEventListener('abort', () => active.delete(t.name))
    },
    waitForToolsUntil: (promise) => {
      ready = promise
    }
  })!
  registerGroup(
    registry,
    async () => [tool, { ...tool, name: 'fail' }],
    (ok) => results.push(ok)
  )
  await ready
  expect(active.size).toBe(0)
  const stop = registerGroup(
    registry,
    async () => [tool],
    (ok) => results.push(ok)
  )
  await ready
  expect(results).toEqual([false, true])
  expect(active.size).toBe(1)
  stop()
  expect(active.size).toBe(0)
  registerGroup(
    registry,
    async () => [tool],
    (ok) => results.push(ok)
  )()
  await ready
  expect(results).toHaveLength(2)
})
test('reject invalid page inputs, private tabs, and cancelled calls before dispatch', async () => {
  const ctrl = new AbortController()
  const catalog = catalogTools(
    ctrl.signal,
    () => ({ collection: '/', price: 'free' }),
    () => {
      throw Error()
    }
  )
  const reader = rssTools(
    ctrl.signal,
    () => defaults,
    () => false
  )
  for (const slugs of [['one'], ['a', 'b', 'c', 'd', 'e']]) {
    expect(await catalog[1].execute({ slugs })).toHaveProperty('fields')
  }
  expect(await reader[1].execute({ tab: 'Saved' })).toHaveProperty('fields')
  expect(await reader[1].execute({ window: '7d', oldest: true })).toHaveProperty('error')
  expect(await reader[3].execute({ url: 'file:///etc/example' })).toHaveProperty('fields')
  ctrl.abort()
  await expect(reader[2].execute({})).rejects.toThrow()
})
