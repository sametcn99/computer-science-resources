import { workerFor, type Tool } from '../registry'
import { choices } from './choices'
import { config } from '../config'

export type Settings = Record<string, string>
export type Draft = {
  text: string
  other: string
  mode: string
  flags: string
  files: File[]
  options: Settings
}
export type Source = { name: string; size: number; type: string }
export type Preferences = Pick<Draft, 'mode' | 'flags' | 'options'>
const sensitiveTools = new Set<Tool>([
  'jwt',
  'headers',
  'cookies',
  'env',
  'qr-wifi',
  'curl-fetch',
  'curl-python',
  'curl-http',
  'curl-json',
  'http-curl',
  'http-fetch',
  'http-parts',
  'http-builder',
  'har-report',
  'env-example',
  'env-compare',
  'json-env',
  'env-export',
  'password',
  'hmac',
  'random-bytes'
])
export const privateTool = (id: Tool) => sensitiveTools.has(id)
export const describe = ({ name, size, type }: File): Source => ({ name, size, type })
export function compatible(a: Source[], b: File[]) {
  return a.length === b.length && a.every((s, i) => s.name === b[i].name && s.size === b[i].size)
}
// This allowlist is deliberately separate from the project payload. Never
// derive preferences from arbitrary editor fields or imported option names.
const formats: Partial<Record<Tool, string[]>> = {
  qr: ['SVG', 'GIF'],
  uuid: ['Canonical', 'Compact', 'Uppercase'],
  diff: ['Lines', 'Words', 'Characters'],
  'json-query': ['Repeat', 'Brackets', 'Index'],
  'json-flat': ['Pointer', 'Dots', 'Brackets']
}
const fixed: Partial<Record<Tool, Record<string, string[]>>> = {
  'json-sort': { sort: ['Recursive', 'Top level'] },
  'csv-sort': { sort: ['Natural', 'Text'] },
  ulid: { sort: ['Random', 'Ascending'] },
  contrast: { contrast: ['Normal', 'Large'] },
  case: { locale: ['Default', 'Turkish'] },
  'favicon-pack': {
    mark: ['Bolt', 'Code', 'Bloom', 'Star', 'Heart', 'Peaks', 'Stack', 'Terminal'],
    fill: ['Gradient', 'Solid', 'Transparent'],
    fit: ['Cover', 'Contain'],
    font: ['sans-serif', 'serif', 'monospace'],
    display: ['standalone', 'fullscreen', 'minimal-ui', 'browser']
  }
}
const limits: Partial<Record<Tool, Record<string, number[]>>> = {
  'csv-redact': { keep: [0, 8] },
  'csv-number': { step: [1, 20] },
  mix: { share: [0, 100] },
  gradient: { angle: [0, 360] },
  qr: { scale: [2, 12], margin: [0, 12] },
  'image-compress': { goal: [1, 8000] },
  'favicon-pack': { radius: [0, 50], padding: [0, 45] }
}
const safeAdjustment = new Set<string>([
  'csv-sample',
  'json-chunks',
  'csv-number',
  'css-units',
  'file-strings',
  'zstd',
  'pdf-png',
  'pdf-contact',
  'pdf-jpeg',
  'pdf-webp',
  'hash-chunks',
  'brotli',
  'brotli-budget',
  'file-split',
  'truncate',
  'wrap',
  'repeat',
  'ngrams',
  'reading-time',
  'text-chunks',
  'pad',
  'tabs',
  'round',
  'signed-bits',
  'histogram',
  'image-resize',
  'image-compress',
  'image-opacity',
  'image-pixelate',
  'image-threshold',
  'image-ascii',
  'image-watermark',
  'svg-png',
  'svg-density',
  'color-ramp',
  'composite',
  'type-scale',
  'css-grid',
  'css-columns',
  'css-stripes',
  'css-focus',
  'css-button',
  'css-spinner',
  'color-mix-css',
  'byte-swap',
  'base64-clean',
  'date-quarter',
  'timecode'
])
function allowed(id: Tool, key: string, v: string) {
  const worker = workerFor(id)
  if (worker === 'pictures' || config[id].engine === 'photon') {
    if (['strength', 'focusX', 'focusY'].includes(key)) return /^\d{1,3}$/.test(v) && +v <= 100
    if (key === 'swatches') return /^\d{1,2}$/.test(v) && +v >= 1 && +v <= 32
    if (key === 'channel') return ['Red', 'Green', 'Blue', 'Luminance'].includes(v)
    if (key === 'position') return ['Top', 'Middle', 'Bottom'].includes(v)
    if (key === 'format' && id === 'image-data') return ['Text', 'JSON'].includes(v)
  }
  if (config[id].engine === 'barcode') {
    if (key === 'scale') return /^[2-6]$/.test(v)
    if (key === 'effort') return ['Thorough', 'Fast'].includes(v)
  }
  const choice = choices[id]
  if (choice && key === choice[0]) return choice.slice(2).includes(v)
  if (key === 'live') return !privateTool(id) && ['on', 'off'].includes(v)
  if (key === 'precision')
    return (
      ['units', 'algorithms', 'maths', 'metrics', 'base'].includes(worker) &&
      /^(?:[1-9]|1[0-5])$/.test(v)
    )
  if (key === 'notation') return worker === 'units' && ['Decimal', 'Scientific'].includes(v)
  if (key === 'format') return formats[id]?.includes(v)
  if (key === 'theme' && id.startsWith('mermaid'))
    return ['default', 'dark', 'forest', 'neutral'].includes(v)
  if (key === 'selected' && id === 'favicon-pack')
    return (
      !v ||
      v
        .split(',')
        .every((x) =>
          /^(?:favicon\.(?:ico|svg)|(?:favicon|apple-touch-icon|android-chrome|maskable)-\d{2,4}x\d{2,4}\.png|apple-touch-icon\.png|site\.webmanifest|head\.html|metadata\.ts|README\.txt)$/.test(
            x
          )
        )
    )
  if (/^#[a-f\d]{6}$/i.test(v)) {
    if (id === 'favicon-pack') return ['from', 'to', 'ink', 'theme'].includes(key)
    if (id === 'qr') return ['foreground', 'background'].includes(key)
    return worker === 'pictures' && key === 'background'
  }
  if (worker === 'pretty') {
    if (key === 'width') return /^\d{2,3}$/.test(v) && +v >= 40 && +v <= 240
    if (key === 'lineEnd') return ['LF', 'CRLF'].includes(v)
    if (key === 'quotes') return ['Double', 'Single'].includes(v)
    if (key === 'semi') return ['Always', 'As needed'].includes(v)
  }
  const range = limits[id]?.[key]
  if (Array.isArray(range)) return /^\d{1,5}$/.test(v) && +v >= range[0] && +v <= range[1]
  return Object.hasOwn(fixed[id] ?? {}, key) && fixed[id]?.[key]?.includes(v)
}
export function prefs(id: Tool, value: Preferences & { other?: string }): Preferences {
  const rule = config[id]
  const options: Settings = {}
  for (const [key, v] of Object.entries(value.options ?? {})) {
    if (
      typeof v === 'string' &&
      v.length <= (key === 'selected' ? 1024 : 48) &&
      allowed(id, key, v)
    )
      options[key] = v
  }
  const adjustment = value.other ?? value.options?.adjustment
  if (
    safeAdjustment.has(id) &&
    typeof adjustment === 'string' &&
    /^\d{1,7}(?:\.\d{1,4})?$/.test(adjustment)
  )
    options.adjustment = adjustment
  return {
    mode: rule.modes?.includes(value.mode) ? value.mode : (rule.modes?.[0] ?? ''),
    flags:
      id === 'regex' && typeof value.flags === 'string' && /^[dgimsuvy]{0,8}$/.test(value.flags)
        ? value.flags
        : 'g',
    options
  }
}
export const localKey = (id: Tool) => 'csbuddy-editor-v1:' + id
export function remembered(id: Tool) {
  try {
    const v = localStorage.getItem(localKey(id))
    if (v) return prefs(id, JSON.parse(v))
  } catch {}
}
type Header = Preferences & {
  version: 1
  id: Tool
  text: string
  other: string
  sources: Source[]
  included: boolean
}
const maxHeader = 2200000
export function pack(id: Tool, d: Draft, include: boolean) {
  if (privateTool(id)) throw Error('This tool only saves preferences.')
  const header: Header = {
    ...prefs(id, d),
    version: 1,
    id,
    text: d.text,
    other: d.other,
    options: d.options,
    sources: d.files.map(describe),
    included: include
  }
  const data = new TextEncoder().encode(JSON.stringify(header))
  if (data.length > maxHeader || d.text.length + d.other.length > 250000)
    throw Error('This project is too large.')
  const head = new DataView(new ArrayBuffer(4))
  head.setUint32(0, data.length)
  return new Blob([head, data, ...(include ? d.files : [])], { type: 'application/octet-stream' })
}
export async function unpack(id: Tool, blob: Blob, limit: number, maxFiles: number) {
  if (privateTool(id) || blob.size < 5 || blob.size > limit + maxHeader + 4)
    throw Error('Unsupported or oversized project.')
  const offset = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0) + 4
  if (offset > maxHeader + 4 || offset > blob.size) throw Error('Invalid project header.')
  const h: Header = JSON.parse(await blob.slice(4, offset).text())
  if (h?.version !== 1 || h.id !== id) throw Error('Choose a version 1 project for this tool.')
  const invalid = () => Error('Invalid project. Your current work is unchanged.')
  if (
    typeof h.text !== 'string' ||
    typeof h.other !== 'string' ||
    h.text.length + h.other.length > 250000 ||
    !Array.isArray(h.sources) ||
    h.sources.length > maxFiles ||
    typeof h.included !== 'boolean' ||
    !h.options ||
    typeof h.options !== 'object' ||
    Array.isArray(h.options) ||
    Object.entries(h.options).some(
      ([k, v]) =>
        !/^[A-Za-z][\w-]{0,30}$/.test(k) ||
        ['prototype', 'constructor'].includes(k) ||
        typeof v !== 'string' ||
        v.length > 10000
    )
  )
    throw invalid()
  const sources: Source[] = [],
    files: File[] = []
  let pos = offset
  for (const src of h.sources) {
    if (
      !src ||
      typeof src.name !== 'string' ||
      src.name.length > 512 ||
      /[/\\\0]/.test(src.name) ||
      !Number.isSafeInteger(src.size) ||
      src.size < 0 ||
      typeof src.type !== 'string' ||
      src.type.length > 200
    )
      throw invalid()
    const { name, size, type } = src
    sources.push({ name, size, type })
    if (h.included) files.push(new File([blob.slice(pos, pos + size)], name, { type }))
    pos += size
  }
  if (pos - offset > limit || (h.included ? pos : offset) !== blob.size) throw invalid()
  return {
    draft: { ...prefs(id, h), text: h.text, other: h.other, files, options: h.options },
    missing: h.included ? [] : sources
  }
}

export function vault<T>(mode: IDBTransactionMode, task: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const conn = indexedDB.open('csbuddy-tool-projects', 1)
    conn.onupgradeneeded = () => conn.result.createObjectStore('items')
    conn.onblocked = conn.onerror = () =>
      reject(Error('Browser storage is unavailable. Try exporting a file.'))
    conn.onsuccess = () => {
      const db = conn.result
      try {
        const tx = db.transaction('items', mode)
        const req = task(tx.objectStore('items'))
        tx.oncomplete = () => resolve(req.result)
        tx.onabort = () => reject(Error('Save failed. Check available space or export a file.'))
      } catch (e) {
        reject(e)
      } finally {
        db.close()
      }
    }
  })
}
