import type { Pack } from './laboratory'

// Cache only the verified bundle. No diagram source or rendered output is shared.
let cached: { integrity: string; code: Promise<string> } | undefined
function engine(pack: Pack) {
  if (!pack.integrity) throw Error('Missing renderer integrity metadata.')
  if (cached?.integrity === pack.integrity) return cached.code
  const code = fetch(pack.url + 'run.js', {
    integrity: pack.integrity,
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(12000)
  })
    .then((response) => response.text())
    .catch((error) => {
      if (cached?.code === code) cached = undefined
      throw error
    })
  cached = { integrity: pack.integrity, code }
  return code
}

// Use one frame per render so diagram settings, callbacks and DOM never cross edits.
export function renderDiagram(
  pack: Pack,
  source: string,
  theme: string,
  signal: AbortSignal,
  host: HTMLDivElement
) {
  return new Promise<string>((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.title = 'Mermaid drawing surface'
    frame.width = '1200'
    frame.height = '800'
    frame.tabIndex = -1
    frame.setAttribute('sandbox', 'allow-scripts')
    const ports = new MessageChannel()
    let done = false
    function finish(error?: string, svg?: string) {
      if (done) return
      done = true
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      ports.port1.close()
      frame.remove()
      if (error || !svg) reject(new Error(error || 'Rendering failed.'))
      else resolve(svg)
    }
    const abort = () => finish('Rendering stopped.')
    const timer = window.setTimeout(
      () => finish('Rendering timed out. Try a smaller diagram.'),
      12000
    )
    signal.addEventListener('abort', abort, { once: true })
    ports.port1.onmessage = ({ data }) => finish(data.error, data.svg)
    frame.onload = () => frame.contentWindow?.postMessage({ source, theme }, '*', [ports.port2])
    // Only the pinned application bundle goes into this document. The user's diagram travels on a private channel.
    if (!pack.integrity || !/^sha256-[a-zA-Z0-9+/]+=*$/.test(pack.integrity)) {
      finish('Update the offline kit to use this renderer.')
      return
    }
    engine(pack)
      .then((code) => {
        if (signal.aborted || done || !host.isConnected) return
        frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src '${pack.integrity}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><body><script>${code}</script>`
        host.append(frame)
      })
      .catch(() => finish('Mermaid could not load. Reconnect or save the engine offline.'))
  })
}

export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.download = name
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export async function png(uri: string, background: string) {
  const img = new Image()
  img.src = uri
  await img.decode()
  const scale = Math.min(2, 4096 / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const g = canvas.getContext('2d')!
  g.fillStyle = background
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(img, 0, 0, canvas.width, canvas.height)
  canvas.toBlob((blob) => {
    if (blob) download('diagram.png', blob)
  })
}
