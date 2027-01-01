import { type Operation, Invalid } from './operation'
export function decode(text: string) {
  try {
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    throw new Invalid('Expected Base64 containing UTF-8 text.')
  }
}
export const run: Operation = ({ text, mode }) => {
  if (mode === 'Decode') return decode(text)
  let value = ''
  for (const byte of new TextEncoder().encode(text)) value += String.fromCharCode(byte)
  return btoa(value)
}
