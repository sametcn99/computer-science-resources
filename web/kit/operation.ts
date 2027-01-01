export type Input = {
  text: string
  other: string
  mode: string
  flags: string
  id?: string
  file?: File
  options?: Record<string, string>
}
export type Operation = (input: Input) => string
export class Invalid extends Error {}
export function requireInput(test: unknown, message: string): asserts test {
  if (!test) throw new Invalid(message)
}
type Task = (input: Input) => string | Promise<string>
export function dispatch(operations: Record<string, Task>): Task {
  return (input) => {
    requireInput(input.id && Object.hasOwn(operations, input.id), 'Unknown tool. Refresh the page.')
    return operations[input.id](input)
  }
}
export function listen(run: Task) {
  self.onmessage = async ({ data }: { data: Input }) => {
    try {
      requireInput(data.text.length + data.other.length <= 250000, 'Use a smaller input.')
      const value = await run(data)
      const binary = data.id?.startsWith('image-') || data.id === 'file-compress'
      requireInput(
        value.length <= (binary ? 11_000_000 : 1_000_000),
        'Output is too large. Use a smaller sample.'
      )
      self.postMessage({ value })
    } catch (e) {
      self.postMessage({
        error: e instanceof Invalid ? e.message : 'Check your input and try again.'
      })
    }
  }
  self.postMessage({ ready: true })
}
