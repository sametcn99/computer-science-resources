import { readFileSync } from 'node:fs'
type Entry = [
  string,
  string,
  { cpu?: string | string[]; os?: string | string[]; libc?: string | string[]; bundled?: boolean },
  string
]
export function locked() {
  const lock = Bun.JSONC.parse(readFileSync('bun.lock', 'utf8')) as {
    packages: Record<string, Entry>
  }
  return Object.entries(lock.packages)
}
export function platformPackages() {
  return new Map(
    locked()
      .filter(
        ([key, [, , meta]]) =>
          meta.cpu ||
          meta.os ||
          meta.libc ||
          meta.bundled ||
          key.startsWith('@img/sharp-wasm32') ||
          key.startsWith('@tailwindcss/oxide-wasm32-wasi') ||
          key.startsWith('@emnapi/')
      )
      .map(([, [spec, , , integrity]]) => [spec, integrity])
  )
}
