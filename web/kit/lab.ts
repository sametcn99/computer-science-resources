type Engine = { url: string; files: string[]; bytes: number }
declare const LAB_FILES: Record<string, Engine>
self.onmessage = async ({ data }) => {
  try {
    const engine = Object.hasOwn(LAB_FILES, data.engine) ? LAB_FILES[data.engine] : undefined
    if (!engine) throw Error('Unknown engine.')
    const base = location.origin + engine.url
    if (data.info) {
      self.postMessage({ info: engine })
      return
    }
    if (data.engine === 'mermaid') throw Error('Open the diagram editor to render Mermaid.')
    const { run } = await import(base + 'run.js')
    const answer = await run({ ...data, base, file: data.files?.[0] })
    if (!answer?.value || answer.value.length > 1000000)
      throw Error('Output is empty or too large. Try a smaller sample.')
    self.postMessage(answer)
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message.slice(0, 500)
          : 'Check your settings and try a smaller file.'
    })
  }
}
self.postMessage({ ready: true })
export {}
