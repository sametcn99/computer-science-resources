export type Input = { text: string; other: string; mode: string; flags: string }
export type Operation = (input: Input) => string
export class Invalid extends Error {}
export function requireInput(test: unknown, message: string): asserts test {
  if (!test) throw new Invalid(message)
}
export function listen(run: Operation) {
  self.onmessage = ({ data }: { data: Input }) => {
    try {
      const value = run(data)
      requireInput(value.length <= 1_000_000, 'Output is too large. Use a smaller sample.')
      self.postMessage({ value })
    } catch (e) {
      self.postMessage({
        error: e instanceof Invalid ? e.message : 'Check your input and try again.'
      })
    }
  }
  self.postMessage({ ready: true })
}
